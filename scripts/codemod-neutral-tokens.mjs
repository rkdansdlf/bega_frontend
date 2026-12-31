#!/usr/bin/env node
// Migrate reviewed light/dark neutral pairs in JSX className attributes.
// Usage: node scripts/codemod-neutral-tokens.mjs --dir src/components/home --dry-run
import { readdir, readFile, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { parseArgs } from 'node:util';
import ts from 'typescript';

const background = /^(?:!?bg-|\[background(?:-color)?:)/;
const borderColor = /^(?:!?border-(?!(?:0|2|4|8|solid|dashed|dotted|double|hidden|none)(?:$|\s))|\[border-color:)/;
const textColor = /^(?:!?text-(?!(?:\d+(?:\.\d+)?|xs|sm|base|lg|xl|\d+xl|body|caption|left|center|right|justify|start|end|wrap|nowrap|balance|pretty)$)|\[color:)/;

const neutralPairs = [
  ['bg-card', background, [
    ['bg-white', 'dark:bg-card'],
    ['bg-white', 'dark:bg-zinc-900'],
    ['bg-white', 'dark:bg-slate-900'],
  ]],
  ['bg-muted', background, [
    ['bg-gray-50', 'dark:bg-zinc-950'],
    ['bg-slate-50', 'dark:bg-slate-900'],
    ['bg-zinc-50', 'dark:bg-zinc-950'],
  ]],
  ['border-border', borderColor, [
    ['border-gray-200', 'dark:border-zinc-800'],
    ['border-zinc-200', 'dark:border-zinc-800'],
    ['border-slate-200', 'dark:border-slate-800'],
    ['border-gray-200', 'dark:border-border'],
  ]],
  ['text-foreground', textColor, [
    ['text-gray-900', 'dark:text-white'],
    ['text-slate-900', 'dark:text-white'],
    ['text-zinc-900', 'dark:text-zinc-100'],
  ]],
  ['text-muted-foreground', textColor, [
    ['text-gray-500', 'dark:text-gray-400'],
    ['text-slate-500', 'dark:text-slate-400'],
    ['text-zinc-500', 'dark:text-zinc-400'],
    ['text-gray-600', 'dark:text-gray-300'],
  ]],
].flatMap(([replacement, conflict, pairs]) => pairs.map(([light, dark]) => ({ light, dark, replacement, conflict })));

const excludedPath = (filename) => /(?:^|\/)(?:landing|retro|visual-qa|stadiums?|stadiumSeatMap)(?:\/|$)|coachStyleTokens|\.(?:test|spec|stories|fixture)\.[jt]sx?$/i
  .test(filename.split(path.sep).join('/'));

const isCompetingColor = (token, match) => match.test(token.split(/:(?![^\[]*\])/).at(-1));

function migrateLiteral(value, surrounding = []) {
  const tokens = [...value.matchAll(/\S+/g)];
  const replacements = new Map();
  for (const { light, dark, replacement, conflict } of neutralPairs) {
    const lightTokens = tokens.filter(([token]) => token === light);
    const darkTokens = tokens.filter(([token]) => token === dark);
    if (lightTokens.length !== 1 || darkTokens.length !== 1) continue;
    // A competing color utility may take precedence once the dark override is removed.
    if (surrounding.some((token) => isCompetingColor(token, conflict)) ||
      tokens.some(([token]) => token !== light && token !== dark && token !== replacement && isCompetingColor(token, conflict))) continue;

    const [lightToken] = lightTokens;
    const [darkToken] = darkTokens;
    replacements.set(lightToken.index, tokens.some(([token]) => token === replacement) ? '' : replacement);
    replacements.set(darkToken.index, '');
  }
  if (!replacements.size) return { value, replacements: 0 };

  let output = value.slice(0, tokens[0].index);
  let previousEnd = tokens[0].index;
  let wroteToken = false;
  for (const { 0: token, index } of tokens) {
    const replacement = replacements.get(index) ?? token;
    if (replacement) {
      if (wroteToken) output += value.slice(previousEnd, index);
      output += replacement;
      wroteToken = true;
    }
    previousEnd = index + token.length;
  }
  return { value: output + value.slice(previousEnd), replacements: replacements.size / 2 };
}

function applyEdits(source, edits) {
  for (const { start, end, value } of edits.sort((a, b) => b.start - a.start)) {
    source = source.slice(0, start) + value + source.slice(end);
  }
  return source;
}

export function migrateNeutralClasses(source, filename = 'component.tsx') {
  if (excludedPath(filename)) return { source, replacements: 0 };
  const ast = ts.createSourceFile(filename, source, ts.ScriptTarget.Latest, false, ts.ScriptKind.TSX);
  if (ast.parseDiagnostics.length) return { source, replacements: 0 };
  const edits = [];
  let replacements = 0;

  function visitClassExpression(expression, surrounding = []) {
    if (ts.isStringLiteral(expression) || ts.isNoSubstitutionTemplateLiteral(expression)) {
      const start = expression.getStart(ast) + 1;
      const end = expression.end - 1;
      const raw = source.slice(start, end);
      if (raw.includes('\\')) return;
      const result = migrateLiteral(raw, surrounding);
      if (result.replacements) {
        edits.push({ start, end, value: result.value });
        replacements += result.replacements;
      }
    } else if (ts.isParenthesizedExpression(expression)) {
      visitClassExpression(expression.expression, surrounding);
    } else if (ts.isConditionalExpression(expression)) {
      visitClassExpression(expression.whenTrue, surrounding);
      visitClassExpression(expression.whenFalse, surrounding);
    } else if (ts.isTemplateExpression(expression) && expression.templateSpans.length === 1) {
      const [{ expression: branch, literal }] = expression.templateSpans;
      const before = expression.head.text;
      const after = literal.text;
      const separated = (!before || /\s$/.test(before)) && (!after || /^\s/.test(after));
      if (separated && ts.isConditionalExpression(branch)) {
        visitClassExpression(branch, [...surrounding, ...`${before} ${after}`.trim().split(/\s+/)]);
      }
    }
  }

  function visit(node) {
    const element = ts.isJsxElement(node) ? node.openingElement : node;
    if ((ts.isJsxOpeningElement(element) || ts.isJsxSelfClosingElement(element)) &&
      element.attributes.properties.some((attr) => ts.isJsxAttribute(attr) &&
        (attr.name.getText(ast) === 'data-fixed-theme' ||
          (attr.name.getText(ast) === 'className' && attr.initializer &&
            /(?:^|[\s"'])(?:dark|light)(?:[\s"']|$)/.test(attr.initializer.getText(ast)))))) return;
    if (ts.isJsxAttribute(node) && node.name.getText(ast) === 'className' && node.initializer) {
      if (ts.isJsxExpression(node.initializer)) {
        if (node.initializer.expression) visitClassExpression(node.initializer.expression);
      } else {
        visitClassExpression(node.initializer);
      }
    }
    ts.forEachChild(node, visit);
  }
  visit(ast);

  return { source: applyEdits(source, edits), replacements };
}

async function* productionComponents(directory) {
  if (excludedPath(directory)) return;
  const entries = await readdir(directory, { withFileTypes: true });
  for (const entry of entries.sort((a, b) => a.name.localeCompare(b.name))) {
    const filename = path.join(directory, entry.name);
    if (entry.isDirectory() && !['__tests__', '__fixtures__', '__mocks__'].includes(entry.name)) {
      yield* productionComponents(filename);
    } else if (entry.isFile() && /\.tsx$/.test(entry.name) && !/\.(test|spec|stories|fixture)\.tsx$/.test(entry.name)) {
      yield filename;
    }
  }
}

export async function migrateDirectory(directory, { dryRun = false, onChange } = {}) {
  let filesChanged = 0;
  let replacements = 0;
  for await (const filename of productionComponents(directory)) {
    const original = await readFile(filename, 'utf8');
    const result = migrateNeutralClasses(original, filename);
    if (result.replacements) {
      onChange?.(filename, result.replacements);
      filesChanged++;
      replacements += result.replacements;
      if (!dryRun) await writeFile(filename, result.source, 'utf8');
    }
  }
  return { filesChanged, replacements };
}

if (process.argv[1] && import.meta.url === pathToFileURL(path.resolve(process.argv[1])).href) {
  const { values } = parseArgs({
    options: {
      dir: { type: 'string', multiple: true, default: ['offseason', 'home', 'mate', 'dm', 'cheer', 'mypage', 'prediction', 'chatbot', 'admin', 'common'].map((area) => `src/components/${area}`) },
      'dry-run': { type: 'boolean', default: false },
      verbose: { type: 'boolean', default: false },
    },
  });
  for (const directory of values.dir) {
    const { filesChanged, replacements } = await migrateDirectory(directory, {
      dryRun: values['dry-run'],
      onChange: values.verbose ? (filename, count) => console.log(`  ${filename}: ${count}`) : undefined,
    });
    console.log(`[neutral-codemod] ${values['dry-run'] ? 'Preview' : 'Applied'} ${directory} · ${filesChanged} files · ${replacements} pairs`);
  }
}
