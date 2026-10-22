import { CreateQuestionSetRequestSchema, type QuestionSetListResponse } from '@buzzer/shared';
import { Router } from 'express';
import { ApiError } from '../http/api-error';
import type { ImportService } from '../import/import-service';
import { IMPORT_MESSAGES } from '../import/messages';
import type { QuestionSetRepository } from './question-set-repository';

/** 題目集 API（contracts/teacher-api.md），掛在 `/api/teacher` 之下。 */
export function questionSetRoutes(importService: ImportService, questionSets: QuestionSetRepository): Router {
  const router = Router();

  router.post('/question-sets', async (req, res) => {
    const { previewId, name } = CreateQuestionSetRequestSchema.parse(req.body);
    res.status(201).json(await importService.createQuestionSet(previewId, name));
  });

  router.get('/question-sets', async (_req, res) => {
    res.json({ items: await questionSets.list() } satisfies QuestionSetListResponse);
  });

  router.get('/question-sets/:id', async (req, res) => {
    const set = await questionSets.get(req.params.id);
    if (set === null) {
      throw new ApiError('QUESTION_SET_NOT_FOUND', IMPORT_MESSAGES.questionSetNotFound.message, { hint: IMPORT_MESSAGES.questionSetNotFound.hint });
    }
    res.json(set);
  });

  return router;
}
