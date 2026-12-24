import { pickStartTab } from '@/core/startTab';
import { TABS, type Tab } from '@/features/home/Shell';
import { kv } from './storage/prefs';

const KEY = 'bt.tab';
export const initialTab = (): Tab => pickStartTab(TABS, typeof window === 'undefined' ? '' : window.location.search, kv.getItem(KEY));
export const rememberTab = (tab: Tab): void => kv.setItem(KEY, tab);
