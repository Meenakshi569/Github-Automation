import { asyncHandler } from '../utils/asyncHandler.js';
import { HTTP_STATUS } from '../utils/constants.js';
import * as webhookService from '../services/webhook.service.js';
import * as eventService from '../services/event.service.js';
import { executeRulesForEvent } from '../services/ruleExecution.service.js';

export const handleGitHubWebhook = asyncHandler(async (req, res) => {
  console.log('Webhook received', {
    path: req.path,
    headers: req.headers['x-github-event'],
    delivery: req.headers['x-github-delivery'],
  });

  try {
    const result = await webhookService.handleIncomingWebhook(req.body, req.headers);

    console.log('Webhook processed', {
      event: result.event,
      supported: result.supported,
      delivery: result.deliveryId,
    });

    if (result.supported) {
      const createdEvent = await eventService.createEvent({
        deliveryId: result.deliveryId,
        eventType: result.event,
        payload: result.payload,
        repositoryId: result.repositoryId,
        repositoryName: result.repositoryName,
        repositoryFullName: result.repositoryFullName,
        senderUsername: result.senderUsername,
        senderAvatar: result.senderAvatar,
      });

      if (!createdEvent) {
        return res.status(HTTP_STATUS.OK).json({
          success: true,
          data: {
            deliveryId: result.deliveryId,
            event: result.event,
            status: 'duplicate',
          },
        });
      }

      try {
        await executeRulesForEvent(createdEvent);
      } catch (error) {
        console.error('Rule execution failed', error);
      }

      return res.status(HTTP_STATUS.OK).json({
        success: true,
        data: {
          deliveryId: result.deliveryId,
          event: result.event,
          status: 'processed',
          eventId: createdEvent._id,
        },
      });
    }

    return res.status(HTTP_STATUS.OK).json({
      success: true,
      data: {
        deliveryId: result.deliveryId,
        event: result.event,
        status: 'ignored',
      },
    });
  } catch (error) {
    console.error('Webhook processing failed', error);

    return res.status(HTTP_STATUS.OK).json({
      success: true,
      data: {
        deliveryId: req.headers['x-github-delivery'] || null,
        event: req.headers['x-github-event'] || null,
        status: 'error',
        message: error.message,
      },
    });
  }
});
