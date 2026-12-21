export interface TrayRow {
  key: number;
  id: string;
  label: string;
  children?: TrayRow[];
}

export interface TrayMenu {
  language: string;
  rows: TrayRow[];
}
