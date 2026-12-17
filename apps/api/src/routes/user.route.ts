import { createDatabaseConnection } from '@lunareclipse/database';
import { createUserRepository } from '@lunareclipse/database/users';
import { asUserID, CreateUser, GetUser } from '@lunareclipse/features/users';
import { Uuid7UserIDGenerator } from '@lunareclipse/helpers';
import { Hono } from 'hono';
import configuration from '../config';

const db = await createDatabaseConnection({
  database: configuration.database.database,
  host: configuration.database.host,
  user: configuration.database.user,
  password: configuration.database.password,
});

const idGenerator = new Uuid7UserIDGenerator();
const userRepository = await createUserRepository(db);

const createUserUseCase = new CreateUser(userRepository, idGenerator);
const getUserUseCase = new GetUser(userRepository)

const app = new Hono();

app.get('/', async (c) => {
  return c.json({ data: "test2" });
});

app.post('/', async (c) => {
  const user = await createUserUseCase.execute({
    displayName: 'John Doe',
    email: 'john.doe@example.com'
  });
  return c.json({ data: user });
});

app.get('/:uuid', async (c) => {
  const user = await getUserUseCase.execute({
    uuid: asUserID(c.req.param('uuid')),
  });
  return c.json({ data: user });
});


export default app;
