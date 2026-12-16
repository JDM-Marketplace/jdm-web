import {
  KEPT_MESSAGE_MAX_AGE_MS,
  KEPT_MESSAGE_SEND_MAX_AGE_MS,
  clearKeptMessage,
  getKeptMessage,
  keepMessage,
  markKeptMessageHandled,
} from './keptMessages';

describe('keptMessages (client feedback V1 #10)', () => {
  beforeEach(() => window.localStorage.clear());

  it('keeps a message per listing', () => {
    keepMessage('ad-1', 'Still for sale?');
    keepMessage('ad-2', 'Any rust?');
    expect(getKeptMessage('ad-1')).toEqual({ message: 'Still for sale?', sendPending: false });
    expect(getKeptMessage('ad-2').message).toBe('Any rust?');
    clearKeptMessage('ad-1');
    expect(getKeptMessage('ad-1')).toBeNull();
  });

  it('sends automatically only within an hour of pressing Send', () => {
    const now = Date.now();
    keepMessage('ad-1', 'Hi', { sendRequested: true }, now);
    expect(getKeptMessage('ad-1', now + 1000).sendPending).toBe(true);
    expect(getKeptMessage('ad-1', now + KEPT_MESSAGE_SEND_MAX_AGE_MS + 1).sendPending).toBe(false);
    // The text is still there for the box
    expect(getKeptMessage('ad-1', now + KEPT_MESSAGE_SEND_MAX_AGE_MS + 1).message).toBe('Hi');
  });

  it('forgets messages after a day', () => {
    const now = Date.now();
    keepMessage('ad-1', 'Hi', {}, now);
    expect(getKeptMessage('ad-1', now + KEPT_MESSAGE_MAX_AGE_MS + 1)).toBeNull();
  });

  it('keeps the text but stops the automatic send once sending started', () => {
    keepMessage('ad-1', 'Hi', { sendRequested: true });
    markKeptMessageHandled('ad-1');
    expect(getKeptMessage('ad-1')).toEqual({ message: 'Hi', sendPending: false });
  });

  it('copes with storage that holds something else', () => {
    window.localStorage.setItem('jdm-kept-messages', 'not json');
    expect(getKeptMessage('ad-1')).toBeNull();
    expect(keepMessage('ad-1', 'Hi')).toBe(true);
  });
});
