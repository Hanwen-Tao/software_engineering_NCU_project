import type { RequestHandler } from 'express';
import { ApiError } from '../http/api-error';
import { TEACHER_AUTH_MESSAGES } from './messages';
import type { TeacherAuth, TeacherSession } from './teacher-auth';

const BEARER_PREFIX = 'Bearer ';

/** 通過驗證後，路由從 `res.locals.teacher` 取得老師頁面。 */
export interface TeacherLocals {
  teacher: TeacherSession;
}

/**
 * 老師驗證 middleware（FR-003）：讀 `Authorization: Bearer <憑證>`，
 * 沒有、格式不對或已失效時一律丟出 `TEACHER_AUTH_REQUIRED`。
 */
export function requireTeacher(teacherAuth: TeacherAuth): RequestHandler {
  return (req, res, next) => {
    const header = req.get('authorization');
    const token = header?.startsWith(BEARER_PREFIX) === true ? header.slice(BEARER_PREFIX.length) : undefined;
    const session = teacherAuth.verify(token);
    if (session === null) {
      throw authRequiredError();
    }
    (res.locals as TeacherLocals).teacher = session;
    next();
  };
}

export function authRequiredError(): ApiError {
  return new ApiError('TEACHER_AUTH_REQUIRED', TEACHER_AUTH_MESSAGES.authRequired.message, { hint: TEACHER_AUTH_MESSAGES.authRequired.hint });
}
