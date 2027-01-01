#!/usr/bin/env bash
# Run Cypress specs in cypress/included against a Vite server on the host network.
#
#   scripts/ci-cypress-included.sh <port> <spec>[,<spec>...]
#   CYPRESS_APP_SERVER=preview scripts/ci-cypress-included.sh <port> <spec>[,<spec>...]
#
# The default is the dev server. preview builds the app first and serves that build. Some specs need
# it: they answer 503 to anything but /api and asset files, which stops dev source modules, or they
# count requests, which React StrictMode doubles in development.
# Why not test:e2e:rescue: its Docker runner rewrites 127.0.0.1 to host.docker.internal, and
# several specs assert a local 127.0.0.1 origin before they install synthetic responses.
# Why the font: cypress/included has no Korean font, so Korean copy renders as .notdef boxes
# and every text-fit assertion measures the wrong glyph widths. Pretendard is the font the app
# loads from its CDN (pinned to the same version), mounted so Chromium matches it by name.
# Why redirector.gvt1.com points at this machine: Electron asks it for a spelling dictionary when it
# starts. A slow answer reaches the first spec as an outside request and fails specs that allow none.
set -euo pipefail

port="$1"
specs="$2"
root="$(cd "$(dirname "$0")/.." && pwd)"
image="cypress/included:${CYPRESS_INCLUDED_VERSION:-16.5.1}"
pretendard_version="1.3.9"
font_dir="${root}/.cache/ci-fonts"

if [[ ! -f "${font_dir}/PretendardVariable.ttf" ]]; then
  mkdir -p "${font_dir}"
  npm pack "pretendard@${pretendard_version}" --silent --pack-destination "${font_dir}" >/dev/null
  tar -xzf "${font_dir}/pretendard-${pretendard_version}.tgz" -C "${font_dir}" --strip-components=4 \
    package/dist/public/variable/PretendardVariable.ttf
  rm -f "${font_dir}/pretendard-${pretendard_version}.tgz"
fi

cd "${root}"
server="npx vite --host 127.0.0.1 --port ${port} --strictPort"
if [[ "${CYPRESS_APP_SERVER:-dev}" == "preview" ]]; then
  export VITE_ENABLE_CLOUDFLARE_PLUGIN=false
  build_dir="$(mktemp -d)"
  trap 'rm -rf "${build_dir}"' EXIT
  npx vite build --outDir "${build_dir}" --emptyOutDir
  server="npx vite preview --outDir ${build_dir} --host 127.0.0.1 --port ${port} --strictPort"
fi

npx start-server-and-test \
  "${server}" "http://127.0.0.1:${port}/" \
  "docker run --rm --network host --shm-size 2g --add-host redirector.gvt1.com:127.0.0.1 \
    -v ${root}:/e2e -v ${font_dir}:/usr/share/fonts/truetype/ci-extra:ro -w /e2e \
    --entrypoint npx ${image} cypress run --browser electron --spec ${specs} \
    --config baseUrl=http://127.0.0.1:${port},video=false"
