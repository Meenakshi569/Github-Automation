import Card from '../../ui/Card.jsx';
import Badge from '../../ui/Badge.jsx';
import Button from '../../ui/Button.jsx';

export default function AvailableRepoCard({ repo, isConnected, onConnect, connecting }) {
  return (
    <Card>
      <div className="min-w-0">
        <h3 className="truncate text-base font-semibold text-slate-900">{repo.name}</h3>
        <p className="mt-2 line-clamp-2 text-sm text-slate-600">
          {repo.description || 'No description provided.'}
        </p>
      </div>

      <div className="mt-4 space-y-2 text-sm">
        <p className="text-slate-600">
          <span className="font-medium text-slate-700">Owner:</span> {repo.owner.login}
        </p>
        <div className="flex flex-wrap items-center gap-2">
          <Badge variant={repo.private ? 'private' : 'public'}>
            {repo.private ? 'Private' : 'Public'}
          </Badge>
          <span className="text-xs text-slate-500">Branch: {repo.default_branch}</span>
        </div>
        <a
          href={repo.html_url}
          target="_blank"
          rel="noopener noreferrer"
          className="inline-block text-sm text-brand-600 hover:text-brand-700 hover:underline"
        >
          View on GitHub
        </a>
      </div>

      <div className="mt-5">
        <Button
          variant={isConnected ? 'secondary' : 'primary'}
          disabled={isConnected}
          loading={connecting}
          onClick={() => onConnect(repo.id)}
          className="w-full"
        >
          {isConnected ? 'Connected' : 'Connect'}
        </Button>
      </div>
    </Card>
  );
}
