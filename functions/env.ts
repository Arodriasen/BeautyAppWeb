import type { EnvAcceso } from '../server/acceso';

export interface Env extends EnvAcceso {
  DB: D1Database;
}
