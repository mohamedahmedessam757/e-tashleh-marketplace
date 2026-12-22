import { incomingUnreadMessageWhere } from './chat-unread.util';

describe('incomingUnreadMessageWhere', () => {
    it('counts unread system messages and messages from the other party', () => {
        expect(incomingUnreadMessageWhere('merchant-user')).toEqual({
            isRead: false,
            isDeletedByAdmin: false,
            OR: [{ senderId: null }, { senderId: { not: 'merchant-user' } }],
        });
    });
});
