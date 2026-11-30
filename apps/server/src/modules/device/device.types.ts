export interface MobileContact {
  id: string;
  name: string;
  nameBangla: string;
  phone: string;
  relationship?: string;
  avatarLetter?: string;
  color?: string;
  isFavorite?: boolean;
}

export interface ConnectedDevice {
  id: string;
  model: string;
  type: "android-adb" | "wireless" | "web-companion";
  status: "connected" | "disconnected" | "ready";
  batteryLevel?: number;
  ipAddress?: string;
  connectionMethod: "usb" | "wifi" | "companion";
}

export interface CallSession {
  id: string;
  caller: string;
  contactName: string;
  phoneNumber: string;
  status: "dialing" | "ringing" | "connected" | "ended";
  startedAt: string;
  method: "adb-call" | "adb-dial" | "web-bridge";
  message: string;
}
