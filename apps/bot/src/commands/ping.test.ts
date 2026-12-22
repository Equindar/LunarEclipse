import { describe, expect, test, vi } from 'vitest';
import ping from './ping';

describe('Ping Command', () => {
  test('should reply with Pong!', async () => {
    const mockReply = vi.fn();

    const mockInteraction = {
      reply: mockReply,
    } as any;

    await ping.execute(mockInteraction);

    expect(mockReply).toHaveBeenCalledWith('Pong!');
  });
});
