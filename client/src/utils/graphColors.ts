import { NodeClassification } from '@codeverse/shared';

export const GITHUB_REPO_URL_REGEX =
  /^https?:\/\/github\.com\/[A-Za-z0-9_.-]+\/[A-Za-z0-9_.-]+(\.git)?\/?$/i;

export function isValidGitHubRepoUrl(url: string): boolean {
  return GITHUB_REPO_URL_REGEX.test(url.trim());
}

export function getClassificationColor(classification: NodeClassification): string {
  switch (classification) {
    case 'root':
    case 'directory':
    case 'service':
      return '#2997FF'; // Selected / Core Blue
    case 'component':
    case 'page':
    case 'hook':
      return '#2997FF'; // Frontend Blue
    case 'controller':
    case 'middleware':
      return '#A77BFF'; // Backend Violet
    case 'model':
      return '#30D158'; // Success / Data Green
    case 'route':
      return '#FF9F0A'; // Impacted / Route Amber
    case 'configuration':
    case 'utility':
    case 'test':
    case 'unknown':
    default:
      return '#A1A1A6'; // Secondary Gray
  }
}

export function getClassificationBadgeClass(classification: NodeClassification): string {
  switch (classification) {
    case 'root':
    case 'directory':
    case 'service':
    case 'component':
    case 'page':
    case 'hook':
      return 'bg-[#2997FF]/15 text-[#2997FF] border-[#2997FF]/30';
    case 'controller':
    case 'middleware':
      return 'bg-[#A77BFF]/15 text-[#A77BFF] border-[#A77BFF]/30';
    case 'model':
      return 'bg-[#30D158]/15 text-[#30D158] border-[#30D158]/30';
    case 'route':
      return 'bg-[#FF9F0A]/15 text-[#FF9F0A] border-[#FF9F0A]/30';
    default:
      return 'bg-white/[0.06] text-ink-secondary border-hairline';
  }
}

export function formatClassificationLabel(classification: NodeClassification): string {
  return classification.charAt(0).toUpperCase() + classification.slice(1);
}
