import type { ChannelType } from '@social/types';

export interface MockCommunity {
  id: string;
  name: string;
  short: string;
  unread?: boolean;
}

export interface MockChannel {
  id: string;
  name: string;
  type: ChannelType;
}

export interface MockPost {
  id: string;
  author: string;
  handle: string;
  initials: string;
  time: string;
  body: string;
  context: string;
  replies: number;
  reactions: number;
  reposts: number;
}

export const communities: MockCommunity[] = [
  { id: 'home', name: '主页', short: '🏠' },
  { id: 'photo', name: '摄影同好', short: '摄', unread: true },
  { id: 'dev', name: '独立开发者', short: '码' },
  { id: 'anime', name: 'ACG 茶话会', short: '番', unread: true },
  { id: 'writing', name: '长文写作', short: '文' },
  { id: 'music', name: '电子音乐', short: '音' },
];

export const channels: MockChannel[] = [
  { id: 'c1', name: '综合时间线', type: 'feed' },
  { id: 'c2', name: '闲聊', type: 'chat' },
  { id: 'c3', name: '作品发布', type: 'media' },
  { id: 'c4', name: '长文/教程', type: 'blog' },
  { id: 'c5', name: '问题求助', type: 'forum' },
  { id: 'c6', name: '短视频', type: 'video' },
];

export const posts: MockPost[] = [
  {
    id: 'p1',
    author: '林深',
    handle: '@lin@localhost',
    initials: '林',
    time: '12 分钟前',
    body: '刚把周末在山里拍的一组照片整理好了，逆光下的雾很有氛围。完整图集发在了 #作品发布 频道，欢迎来拍砖 📷',
    context: '摄影同好 · 综合时间线',
    replies: 8,
    reactions: 42,
    reposts: 5,
  },
  {
    id: 'p2',
    author: 'Ava',
    handle: '@ava@localhost',
    initials: 'A',
    time: '34 分钟前',
    body: '写了一篇关于「联邦化社交的内容寻址」的长文，Markdown 渲染 + 代码块都跑通了。下一步想试试把它通过 ActivityPub 推到 Fediverse。',
    context: '独立开发者 · 长文/教程',
    replies: 13,
    reactions: 67,
    reposts: 21,
  },
  {
    id: 'p3',
    author: '今夜不睡',
    handle: '@owl@localhost',
    initials: '夜',
    time: '1 小时前',
    body: '新番第一集看完，作画质量在线。建了个讨论串在 #问题求助 旁边的论坛频道，剧透请打码 🙈',
    context: 'ACG 茶话会 · 综合时间线',
    replies: 25,
    reactions: 88,
    reposts: 9,
  },
];
