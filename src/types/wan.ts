export type GroupId = 'mpls' | 'route' | 'svc' | 'vpn' | 'fr';

export interface TpItem {
  id: string;
  group: GroupId;
  num: string;
  shortLabel: string;
  title: string;
  desc: string;
  cmds: string[];
  cr: string;
  crFileName?: string;
  approj: string;
  real: boolean;
  tool: string;
  slides: number;
  commands: number;
  wireshark: number;
}

export interface GroupInfo {
  id: GroupId;
  name: string;
  desc: string;
}

export type SlideKind = 'show' | 'type' | 'click';

export interface SimSlide {
  img: number;
  step: string;
  text: string;
  kind: SlideKind;
  dur?: number;
  x?: number;
  box?: [number, number, number, number];
  answers?: string[];
  hint?: string;
}

export interface SimData {
  w: number;
  h: number;
  images: string[];
  slides: SimSlide[];
}

export type SlideResult = 'first' | 'retry' | 'skipped' | 'demo' | null;

export interface TpProgress {
  bestFirst: number;
  totalCmd: number;
  completedAt: number;
}

export interface UserCapture {
  id: string;
  tpId: string;
  title: string;
  tool: 'GNS3' | 'Wireshark' | 'Packet Tracer' | 'Autre';
  commandOrFilter: string;
  note: string;
  dataUrl: string;
  createdAt: number;
}
