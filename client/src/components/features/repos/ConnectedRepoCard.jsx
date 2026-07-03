import Card from '../../ui/Card.jsx';

import Badge from '../../ui/Badge.jsx';

import Button from '../../ui/Button.jsx';



export default function ConnectedRepoCard({

  repo,

  onDisconnect,

  onConfigureWebhook,

  disconnecting,

  configuringWebhook,

}) {

  return (

    <Card>

      <div className="flex items-start justify-between gap-3">

        <div className="min-w-0 flex-1">

          <h3 className="truncate text-base font-semibold text-slate-900">{repo.repoName}</h3>

          <p className="mt-1 text-sm text-slate-600">{repo.owner}</p>

        </div>

        <Badge variant="connected">Connected</Badge>

      </div>



      <div className="mt-4 flex flex-wrap items-center gap-2">

        <Badge variant={repo.private ? 'private' : 'public'}>

          {repo.private ? 'Private' : 'Public'}

        </Badge>

        <span className="text-xs text-slate-500">Branch: {repo.defaultBranch}</span>

      </div>



      <div className="mt-4">

        {repo.webhookConfigured ? (

          <Badge variant="success">Webhook Connected ✅</Badge>

        ) : (

          <div className="space-y-3">

            <Badge variant="warning">Webhook Not Configured</Badge>

            <Button

              variant="primary"

              loading={configuringWebhook}

              onClick={() => onConfigureWebhook(repo.id)}

              className="w-full"

            >

              Configure Webhook

            </Button>

          </div>

        )}

      </div>



      <div className="mt-5">

        <Button

          variant="danger"

          loading={disconnecting}

          onClick={() => onDisconnect(repo.id)}

          className="w-full"

        >

          Disconnect

        </Button>

      </div>

    </Card>

  );

}

