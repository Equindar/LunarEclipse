// --- Exports
// Application: Ports
export { type IdGenerator } from './application/ports/IdGenerator.js';

// Application: UseCases
export { CreateUser } from './application/logic/CreateUser.impl.js';
export { GetUser } from './application/logic/GetUser.impl.js';

// Domain/Core: Errors
export * from './core/errors/InvalidEmailError.js';

// Domain/Core: Entities / Value Objects
export { User } from './core/entities/User.js';
export { asEmail, type Email } from './core/value-objects/Email.js';
export { asUserID, type UserID } from './core/value-objects/UserID.js';

// Domain/Core: Repositories
export type { UserRepository } from './core/repositories/UserRepository.js';

export type { CreateUserInput, CreateUserOutput, CreateUserUseCase } from './core/usecases/CreateUserUsecase.js';
export type { GetUserInput, GetUserOutput, GetUserUseCase } from './core/usecases/GetUserUsecase.js';




