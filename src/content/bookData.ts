/// <reference types="vite/client" />
import { loadUnit } from './loader';
import type { Unit } from './schema';

// Every unit file in Book 1 is picked up automatically: adding a unit needs no code change.
const files = import.meta.glob('../../content/book1/units/*.json', { eager: true, import: 'default' });

export const book1Units: Unit[] = Object.values(files).map(loadUnit).sort((a, b) => a.order - b.order);
