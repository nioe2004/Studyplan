export type FriendshipStatus = 'pending' | 'accepted' | 'declined';

export interface FriendshipRecord {
  id: string; // ID deterministico `${minId}_${maxId}`
  userIds: [string, string];
  requesterId: string;
  recipientId: string;
  requesterName: string;
  requesterDegree: string;
  recipientName: string;
  recipientDegree: string;
  status: FriendshipStatus;
  createdAt: string;
  source: 'local' | 'cloud';
}

export interface FriendPartyInfo {
  id: string;
  name: string;
  degree: string;
}

/**
 * Costruisce un ID deterministico e simmetrico per una coppia di utenti (evita duplicati incrociati)
 */
export function buildDeterministicFriendshipId(idA: string, idB: string): string {
  const [first, second] = idA < idB ? [idA, idB] : [idB, idA];
  return `${first}_${second}`;
}

export function getOtherParty(
  friendship: FriendshipRecord,
  currentUserId: string
): FriendPartyInfo {
  if (friendship.requesterId === currentUserId) {
    return {
      id: friendship.recipientId,
      name: friendship.recipientName,
      degree: friendship.recipientDegree,
    };
  }
  return {
    id: friendship.requesterId,
    name: friendship.requesterName,
    degree: friendship.requesterDegree,
  };
}

export function partitionFriendshipsForUser(
  friendships: FriendshipRecord[],
  currentUserId: string
): {
  accepted: FriendshipRecord[];
  incomingPending: FriendshipRecord[];
  outgoingPending: FriendshipRecord[];
} {
  const accepted: FriendshipRecord[] = [];
  const incomingPending: FriendshipRecord[] = [];
  const outgoingPending: FriendshipRecord[] = [];

  for (const f of friendships) {
    if (!f.userIds.includes(currentUserId)) continue;
    if (f.status === 'accepted') {
      accepted.push(f);
    } else if (f.status === 'pending') {
      if (f.recipientId === currentUserId) {
        incomingPending.push(f);
      } else if (f.requesterId === currentUserId) {
        outgoingPending.push(f);
      }
    }
  }

  return { accepted, incomingPending, outgoingPending };
}

/**
 * Verifica se `viewerId` può visualizzare in sola lettura il piano di studio di `ownerId`
 */
export function canViewStudyPlan(
  friendships: FriendshipRecord[],
  viewerId: string,
  ownerId: string
): boolean {
  if (viewerId === ownerId) return true;
  const fid = buildDeterministicFriendshipId(viewerId, ownerId);
  return friendships.some((f) => f.id === fid && f.status === 'accepted');
}
