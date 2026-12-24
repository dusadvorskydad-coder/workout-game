import type { Avatar } from '../types';

export type Avatar3DProps = { avatar: Avatar; face: string | null; size: number };
export type Avatar3DHandle = { snapshot: () => string | null };
