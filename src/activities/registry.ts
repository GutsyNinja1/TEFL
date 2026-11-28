import type { ComponentType } from 'preact';
import type { ActivityType } from '../content/schema';
import type { ActivityProps } from './types';

// Each component narrows `activity` to its own variant; the registry stores them loosely.
// eslint-disable-next-line @typescript-eslint/no-explicit-any
type AnyActivityComponent = ComponentType<ActivityProps<any>>;

const registry = new Map<string, AnyActivityComponent>();

export function registerActivity(type: ActivityType, component: AnyActivityComponent): void {
  registry.set(type, component);
}

export function getActivity(type: string): AnyActivityComponent | undefined {
  return registry.get(type);
}
