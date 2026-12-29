import { Link } from 'react-router-dom';

import { buildLoginPath } from '../../utils/loginRedirect';
import MobilePageActions, { mobilePageActionClass, mobilePageActionLabelClass } from '../layout/MobilePageActions';
import { UserIcon } from '../icons/CheerShellIcons';

export default function MateGuestMobileActions() {
  return (
    <MobilePageActions label="같이가요 하단 메뉴" testId="mate-list-mobile-bottom-nav">
      <Link to={buildLoginPath('/mate')} className={mobilePageActionClass} aria-label="같이가요 로그인">
        <UserIcon aria-hidden="true" className="h-5 w-5" />
        <span className={mobilePageActionLabelClass}>로그인</span>
      </Link>
    </MobilePageActions>
  );
}
