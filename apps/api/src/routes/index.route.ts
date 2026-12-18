import { Hono } from "hono";
import auth from "./auth.route";
import combat from './combat.route';
import health from './health.route';
import status from './status.route';

const router = new Hono()
  // --- Registering Middlewares

  // --- Registering Routes
  .route('/health', health)
  .route('/status', status)
  // .route('/users', user)
  .route('/auth', auth)
  .route('/combat', combat);

  export default router;
