import { renderMarkdownToHtml, stripLeadingMarkdownHeading } from '../../utils/simpleMarkdown';

import './simple-markdown-content.css';

type SimpleMarkdownContentProps = {
  content: string;
  className?: string;
  omitFirstHeading?: boolean;
  /** renderMarkdownToHtml 의 headingLevelOffset 과 같다. 첫 제목을 뺀 문서의 제목 단계를 맞출 때 쓴다. */
  headingLevelOffset?: number;
};

export default function SimpleMarkdownContent({
  content,
  className = 'simple-markdown-content',
  omitFirstHeading = false,
  headingLevelOffset = 0,
}: SimpleMarkdownContentProps) {
  const resolvedContent = omitFirstHeading ? stripLeadingMarkdownHeading(content) : content;

  return <div className={className} dangerouslySetInnerHTML={{ __html: renderMarkdownToHtml(resolvedContent, { headingLevelOffset }) }} />;
}
