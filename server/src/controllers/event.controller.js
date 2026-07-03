import { asyncHandler } from '../utils/asyncHandler.js';
import { HTTP_STATUS } from '../utils/constants.js';
import * as eventService from '../services/event.service.js';

export const listEvents = asyncHandler(async (req, res) => {
  const { page, limit, repository, eventType, search } = req.query;
  const result = await eventService.listEvents({ page, limit, repository, eventType, search });

  res.status(HTTP_STATUS.OK).json({
    success: true,
    data: result,
  });
});

export const getEvent = asyncHandler(async (req, res) => {
  const event = await eventService.getEventById(req.params.id);

  res.status(HTTP_STATUS.OK).json({
    success: true,
    data: event,
  });
});
