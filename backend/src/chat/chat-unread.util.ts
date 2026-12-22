/**
 * Incoming unread messages for a chat participant.
 * System messages have a null senderId; SQL `<> userId` drops those rows,
 * so they must be included explicitly.
 */
export function incomingUnreadMessageWhere(userId: string) {
    return {
        isRead: false,
        isDeletedByAdmin: false,
        OR: [{ senderId: null }, { senderId: { not: userId } }],
    };
}
