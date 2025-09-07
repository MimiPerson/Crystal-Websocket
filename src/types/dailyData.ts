// Interfaces defining the structure of VIP-related data

interface DailyData {
  data: dataList;
  vipList: VIPList;
}

interface VIPEntry {
  user_id: string;
  name: string;
  count?: number;
}
interface dataList {
  date: Date;
  bongoCatCode: string | null;
  subscribers: VIPEntry[];
  gifters: VIPEntry[];
  cheers: VIPEntry[];
}

interface VIPList {
  first: VIPEntry; // First subscriber VIP
  sub: VIPEntry; // Regular subscriber VIP
  gift: VIPEntry & { count: number }; // Gift sub VIP with count
  bits: VIPEntry & { count: number }; // Bits VIP with count
}
export { DailyData, VIPEntry, dataList, VIPList };
