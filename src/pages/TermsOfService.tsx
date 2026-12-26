import SimpleMarkdownContent from '../components/common/SimpleMarkdownContent';
import './legal-document.css';
import termsContent from '../../docs/privacy_policy.md?raw';

export default function TermsOfService() {
  return (
    <div className="min-h-screen bg-gray-50 dark:bg-background transition-colors duration-200 py-12 px-[12px] sm:px-6 lg:px-8">
      <div className="max-w-3xl mx-auto bg-white dark:bg-card rounded-lg shadow-lg">
        <div className="px-[12px] py-8 sm:p-10">
          <h1 className="break-keep text-[length:min(1.875rem,10vw)] font-bold leading-tight text-gray-900 dark:text-white mb-6 border-b border-zinc-200/80 dark:border-border pb-4">
            이용약관
          </h1>
          <SimpleMarkdownContent content={termsContent} className="simple-markdown-content legal-document-content" omitFirstHeading headingLevelOffset={-1} />
        </div>
      </div>
    </div>
  );
}
