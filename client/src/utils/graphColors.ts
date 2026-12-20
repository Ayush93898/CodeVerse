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
      return '#8B5CF6'; // node-module / primary violet
    case 'component':
    case 'page':
    case 'hook':
      return '#4CD7F6'; // node-component cyan
    case 'controller':
    case 'middleware':
      return '#3B82F6'; // node-backend blue
    case 'model':
      return '#36D399'; // node-database green
    case 'route':
      return '#FBBF24'; // node-route amber
    case 'configuration':
    case 'utility':
    case 'test':
    case 'unknown':
    default:
      return '#9299AC'; // node-utility grey
  }
}

export function getClassificationBadgeClass(classification: NodeClassification): string {
  switch (classification) {
    case 'root':
    case 'directory':
    case 'service':
      return 'bg-primary-container text-on-primary-container border-primary/40';
    case 'component':
    case 'page':
    case 'hook':
      return 'bg-secondary-container text-on-secondary-container border-secondary/40';
    case 'controller':
    case 'middleware':
      return 'bg-surface-container text-node-backend border-node-backend/40';
    case 'model':
      return 'bg-success-container text-on-success-container border-success/40';
    case 'route':
      return 'bg-warning-container text-on-warning-container border-warning/40';
    default:
      return 'bg-surface-container text-on-surface-secondary border-outline';
  }
}

export function formatClassificationLabel(classification: NodeClassification): string {
  return classification.charAt(0).toUpperCase() + classification.slice(1);
}
