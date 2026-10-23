import { TeacherSessionRequestSchema, type TeacherSessionResponse } from '@buzzer/shared';
import { Router } from 'express';
import { ApiError } from '../http/api-error';
import { TEACHER_AUTH_MESSAGES } from './messages';
import type { TeacherAuth } from './teacher-auth';
import { requireTeacher } from './teacher-auth-middleware';

/**
 * 老師 PIN 驗證（002 contracts/http-api.md），掛在 `/api/teacher` 的最前面：
 * `POST /session` 不需要憑證；之後掛上老師驗證 middleware，後面所有 `/api/teacher` 路由都要憑證（R-13）。
 */
export function teacherSessionRoutes(teacherAuth: TeacherAuth): Router {
  const router = Router();

  router.post('/session', (req, res) => {
    const { pin } = TeacherSessionRequestSchema.parse(req.body);
    const session = teacherAuth.login(pin);
    if (session === null) {
      throw new ApiError('PIN_INCORRECT', TEACHER_AUTH_MESSAGES.pinIncorrect.message, { hint: TEACHER_AUTH_MESSAGES.pinIncorrect.hint });
    }
    res.status(201).json({ token: session.token } satisfies TeacherSessionResponse);
  });

  router.use(requireTeacher(teacherAuth));

  router.get('/session', (_req, res) => {
    res.status(204).end();
  });

  return router;
}
