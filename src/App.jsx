import React, { useState, useEffect, useMemo, useCallback, useRef } from 'react';
import { 
  PieChart, Pie, Cell, BarChart, Bar, XAxis, YAxis, CartesianGrid, 
  Tooltip as RechartsTooltip, Legend, ResponsiveContainer
} from 'recharts';
import { 
  PieChart as PieIcon, ArrowUpCircle, ArrowDownCircle, RefreshCw, Settings, 
  TrendingUp, DollarSign, Briefcase, FileText, AlertCircle, BarChart2, 
  Loader2, Wifi, WifiOff, LineChart as LineIcon, Info, AlertTriangle, 
  ArrowUp, ArrowDown, ArrowUpDown, Move, Sparkles, Bot, ChevronDown, ChevronUp, 
  FileSearch, Save, Key, Cpu, Calculator, Globe, CheckCircle, Database, 
  BrainCircuit, Lock, MessageSquare, Send, Target, Clock, Activity, 
  ClipboardCheck, ShieldAlert, Crosshair, Repeat, BarChart4, TrendingDown, 
  Percent, Layers, Link as LinkIcon, XCircle, PlusCircle, Trash2, Edit, Cloud
} from 'lucide-react';

/**
 * Alpha 投資戰情室 - 前端互動儀表板與 AI 決策系統 (V58.9 交易 Note 備註與「方向 (選填)」欄位完整相容版)
 *
 * [V58.9 核心升級]
 * 1. 新增交易 Note 備註欄位 (TradeRecordModal / handleRecordTrade)：
 *    - 記帳彈窗新增「交易備註 (Note，選填)」輸入框（上限 200 字、自動清除換行與前後空白）並即時呈現於寫入預覽列。
 *    - 送出時推播 note 欄位至後端 ADD_TRADE 端點（對齊試算表既有 Note 欄位並強制 @ 純文字防轉型），系統日誌同步顯示備註內容與補欄狀態。
 * 2. 完整相容 Google 表單「方向 (選填)」欄位標題 (computePortfolioLedger)：
 *    - 修復 CSV 重讀時漏讀「方向 (選填)」之問題，擴充比對「方向 / 方向 (選填) / 方向(選填) / 交易方向 / 買賣 / 動作」及含「方向」字樣之欄位標題。
 * 3. 歷史走勢 K 線圖左側提示卡顯示交易 Note 備註（相容 Note / note / 備註，可選功能）。
 *
 * [承襲 V58.8 / V58.7 / V58.6 / V58.5 / V58.4 / V58.3 / V58.2 / V58.1 / V58-A / V57.2 完整功能]
 * - 雙視角 KPI 摘要卡片 (KpiSummaryCards)：總資產含現金，投入成本／未實現損益／主 ROI 僅計股債並於副標保留含現金對照
 * - 買賣／定存交易記帳彈窗 (TradeRecordModal)：支援目前持股／觀察名單／自行輸入三模式寫回 Google 表單「工作表1」
 * - 衰退期 (RECESSION) 實體經濟確認門檻（就業轉弱或利差倒掛確認，避免台股單日重挫誤判衰退）
 * - VIX 連續低於 20 交易日天數 (below20Streak) × 戰術微調雙遲滯狀態機 × 牛陡加碼債券 10Y >= 4.0% 殖利率地板 × 防禦期核心超配停買稀釋
 * - 債券型核心 (BOND_CORE) 方案 B：長債 +18%(-6% 減35% / -10% 減剩餘50%)、中短債 +10%(-4% / -7%)，永不因鎖利全清，保留約 32.5% 核心領息底倉
 * - 支援「現金/高利率定存」帳本與排程排除 (isCashOrDeposit) 及外幣定存即時匯兌換算
 * - 分析報告時間 UTC+8 正規化 (formatReportTimeTaipei)，根治慢 8 小時問題
 * - 四層防遺失歷史 K 線引擎（GAS GET_HISTORY ＋ Yahoo 雙主機 ＋ 台股官方月日線補齊 ＋ 本地 30 日防退化快取 ＋ 昨收補位安全網）
 * - 觀察名單管理與雲端雙向同步 (AI_觀察名單) ＋ 跨裝置自動補抓即時報價
 * - 程式級停利／停損明確價位與賣出股數執行引擎 (buildExitExecutionPlan)
 * - 帳本閉環 (移動加權平均成本 × 出清歸零自動重置波段與右側確認邊界 × 鎖利防重複 SET_TRAILING_EXEC) × 獨立系統執行日誌 (addLog)
 */

const DEMO_DATA = [
  { 日期: '2015-01-15', 標的: '2330.TW', 名稱: '台積電', 類別: '股票', 價格: 140, 股數: 1000, 策略: '基礎買入', 金額: 140000, 自動分析: 'ON' },
  { 日期: '2020-03-20', 標的: '2330.TW', 名稱: '台積電', 類別: '股票', 價格: 270, 股數: 500, 策略: '金字塔_S1', 金額: 135000, 自動分析: 'ON' },
  { 日期: '2018-02-20', 標的: '0050.TW', 名稱: '元大台灣50', 類別: '股票', 價格: 80, 股數: 2000, 策略: '基礎買入', 金額: 160000, 自動分析: 'ON' },
  { 日期: '2021-03-10', 標的: '00679B.TWO', 名稱: '元大美債20年', 類別: '債券', 價格: 30, 股數: 1000, 策略: '基礎買入', 金額: 30000, 自動分析: 'ON' }
];

const COLORS = ['#3B82F6', '#8B5CF6', '#10B981', '#F59E0B', '#EF4444', '#EC4899', '#6366F1'];

const STRATEGY_CONFIG = {
  '基礎買入': { color: '#EF4444', label: '基礎買入', shape: 'circle' },
  '金字塔_S1': { color: '#F97316', label: '金字塔_S1', shape: 'triangle' },
  '金字塔_S2': { color: '#EAB308', label: '金字塔_S2', shape: 'triangle' },
  '金字塔_S3': { color: '#84CC16', label: '金字塔_S3', shape: 'triangle' },
  'K值超賣': { color: '#3B82F6', label: 'K值超賣', shape: 'diamond' },
  'MA60有撐': { color: '#8B5CF6', label: 'MA60有撐', shape: 'star' },
  'MA120有撐': { color: '#06B6D4', label: 'MA120有撐', shape: 'square' },
  'MA240有撐': { color: '#F43F5E', label: 'MA240有撐', shape: 'hexagon' },
  '減碼': { color: '#F43F5E', label: '減碼/鎖利', shape: 'diamond' },
  '出清': { color: '#EC4899', label: '全數出清', shape: 'cross' },
  'default': { color: '#64748B', label: '其他策略', shape: 'cross' }
};

const CATEGORY_STYLES = {
  '股票': { color: '#3B82F6', badge: 'bg-blue-900 text-blue-200' },
  '債券': { color: '#A855F7', badge: 'bg-purple-900 text-purple-200' },
  '現金/高利率定存': { color: '#10B981', badge: 'bg-emerald-900 text-emerald-200' },
  '定存': { color: '#22C55E', badge: 'bg-green-900 text-green-200' },
  'default': { color: '#64748B', badge: 'bg-slate-700 text-slate-300' }
};

const AVAILABLE_MODELS = [
  { id: 'gemini-4-neon', name: 'Gemini 4 Neon (最新預設)' },
  { id: 'gemini-3.8-flash', name: 'Gemini 3.8 Flash (穩定備援)' },
  { id: 'gemini-3.5-flash-lite', name: 'Gemini 3.5 Flash-Lite (極速備援)' }
];

const ASSET_TYPES = {
  'CORE': { label: '核心資產', color: 'text-blue-300', bg: 'bg-blue-900/50', border: 'border-blue-500/50' },
  'SATELLITE': { label: '衛星資產', color: 'text-orange-300', bg: 'bg-orange-900/50', border: 'border-orange-500/50' }
};

const STRATEGY_PROFILES = {
  'MARKET_CORE': {
    id: 'MARKET_CORE',
    label: '市值型核心',
    shortLabel: '市值核心',
    type: 'CORE',
    isEquity: true,
    color: 'text-blue-300',
    bg: 'bg-blue-900/50',
    border: 'border-blue-500/50'
  },
  'BOND_CORE': {
    id: 'BOND_CORE',
    label: '債券型核心',
    shortLabel: '債券核心',
    type: 'CORE',
    isEquity: false,
    color: 'text-purple-300',
    bg: 'bg-purple-900/50',
    border: 'border-purple-500/50'
  },
  'THEME_SATELLITE': {
    id: 'THEME_SATELLITE',
    label: '主題型衛星',
    shortLabel: '主題衛星',
    type: 'SATELLITE',
    isEquity: true,
    color: 'text-orange-300',
    bg: 'bg-orange-900/50',
    border: 'border-orange-500/50'
  }
};

const ADDON_LABELS = {
  'NONE': '無',
  'PYRAMID': '跌幅金字塔',
  'TECHNICAL': '技術指標',
  'YIELD_MACRO': '殖利率/總經訊號'
};

const Card = ({ children, title, className = "", noPadding = false }) => (
  <div className={`border border-slate-700 bg-slate-800 rounded-xl flex flex-col shadow-lg overflow-hidden ${className}`}>
    {title && (
      <div className="border-b border-slate-700 bg-slate-900/50 px-3 py-2 text-sm font-semibold text-slate-200 text-center flex-none">
        {title}
      </div>
    )}
    <div className={`flex-1 relative flex flex-col ${noPadding ? '' : 'p-3'}`}>
      {children}
    </div>
  </div>
);

const TextRow = ({ label, value, valueColor = "text-white" }) => (
  <div className="flex justify-between items-center py-0.5 text-xs">
    <span className="text-slate-400">{label}</span>
    <span className={`font-mono ${valueColor}`}>{value}</span>
  </div>
);

const IndicatorDot = ({ color }) => {
  const colorMap = {
    green: "bg-green-500 shadow-[0_0_8px_#22c55e]",
    red: "bg-red-500 shadow-[0_0_8px_#ef4444]",
    yellow: "bg-yellow-500 shadow-[0_0_8px_#eab308]"
  };
  return <div className={`w-3 h-3 rounded-full ${colorMap[color] || 'bg-slate-500'}`} />;
};

const SirenBeacon = ({ level = 'green' }) => {
  const palette = {
    red: { main: '#ef4444', light: '#fca5a5', glow: 'rgba(239, 68, 68, 0.65)' },
    yellow: { main: '#f59e0b', light: '#fde68a', glow: 'rgba(245, 158, 11, 0.65)' },
    green: { main: '#22c55e', light: '#86efac', glow: 'rgba(34, 197, 94, 0.65)' }
  }[level] || { main: '#64748b', light: '#cbd5e1', glow: 'rgba(100, 116, 139, 0.4)' };

  return (
    <div className="relative flex items-center justify-center w-11 h-11 shrink-0">
      <div
        className="absolute inset-1 rounded-full blur-md opacity-70 animate-pulse"
        style={{ backgroundColor: palette.glow }}
      />
      <svg viewBox="0 0 40 40" className="w-10 h-10 relative z-10 overflow-visible">
        <g stroke={palette.light} strokeWidth="1.8" strokeLinecap="round" opacity="0.9">
          <line x1="20" y1="3" x2="20" y2="7" />
          <line x1="8" y1="9" x2="11" y2="12" />
          <line x1="32" y1="9" x2="29" y2="12" />
          <line x1="5" y1="20" x2="9" y2="20" />
          <line x1="35" y1="20" x2="31" y2="20" />
        </g>
        <path
          d="M 13 27 L 13 18 A 7 7 0 0 1 27 18 L 27 27 Z"
          fill={palette.main}
          stroke={palette.light}
          strokeWidth="1.2"
        />
        <path
          d="M 16 24 L 16 18.5 A 4 4 0 0 1 20 14.5"
          fill="none"
          stroke="#ffffff"
          strokeWidth="1.5"
          strokeLinecap="round"
          opacity="0.7"
        />
        <rect x="10" y="27" width="20" height="4" rx="1.5" fill="#1e293b" stroke={palette.main} strokeWidth="1.2" />
      </svg>
    </div>
  );
};

// 工具函式：資產判斷與日期正規化
const isCashOrDeposit = (category = '', symbol = '') => {
  const c = String(category || '').trim();
  const s = String(symbol || '').trim().toUpperCase();
  return (
    c === '定存' ||
    c === '現金/高利率定存' ||
    c.includes('現金') ||
    c.includes('定存') ||
    c.includes('活存') ||
    s === '定存' ||
    s === '現金' ||
    s === 'CASH' ||
    s.includes('-TD') ||
    s.includes('-CASH')
  );
};

const getCashCurrencyCode = (symbol = '') => {
  const s = String(symbol || '').trim().toUpperCase();
  const m = s.match(/^([A-Z]{3})-(TD|CASH)$/);
  return m ? m[1] : null;
};

const isUsAsset = (symbol) => {
  if (!symbol || isCashOrDeposit('', symbol) || symbol === 'TWD=X' || symbol.startsWith('^')) return false;
  return !symbol.includes('.TW') && !symbol.includes('.TWO');
};


const detectAssetType = (symbol = '', name = '', category = '') => {
  const s = String(symbol).toUpperCase();
  const n = String(name);
  const c = String(category);
  const isBond = c.includes('債') || n.includes('債') || ['TLT', 'IEF', 'SHY', 'BND', 'AGG', 'TMF', 'SGOV'].includes(s);
  const isEtf = n.includes('ETF') || s.startsWith('00') || ['SPY', 'QQQ', 'VOO', 'VTI', 'VT', 'SMH', 'SOXX', 'TLT', 'IEF', 'BND', 'AGG', 'SGOV'].includes(s);
  if (isBond && isEtf) return 'BOND_ETF';
  if (isBond) return 'BOND';
  if (isEtf) return 'ETF';
  return 'STOCK';
};

const getDefaultStrategyProfile = (symbol = '', name = '', category = '', type = 'CORE') => {
  if (type === 'SATELLITE') return 'THEME_SATELLITE';
  const aType = detectAssetType(symbol, name, category);
  if (aType === 'BOND' || aType === 'BOND_ETF') return 'BOND_CORE';
  return 'MARKET_CORE';
};

const normalizeStrategyProfile = (rawProfile) => {
  const clean = String(rawProfile || '').trim().toUpperCase();
  if (clean === 'THEMATIC_SATELLITE' || clean === 'THEME_SATELLITE') return 'THEME_SATELLITE';
  if (clean === 'BOND_CORE') return 'BOND_CORE';
  if (clean === 'MARKET_CORE') return 'MARKET_CORE';
  return '';
};

const resolveStrategyProfile = (symbol = '', name = '', category = '', settings = {}) => {
  const normalized = normalizeStrategyProfile(settings?.profile);
  if (normalized && STRATEGY_PROFILES[normalized]) {
    return normalized;
  }
  return getDefaultStrategyProfile(symbol, name, category, settings?.type || 'CORE');
};

const isLongTermBond = (name = '', symbol = '') => {
  const n = String(name || '');
  const s = String(symbol || '').trim().toUpperCase().replace(/\.TWO$|\.TW$/i, '');
  const longBondTickers = ['TLT', 'TMF', 'VGLT', 'EDV', 'ZROZ', 'SPTL'];
  return (
    n.includes('20年') ||
    n.includes('25年') ||
    n.includes('30年') ||
    n.includes('長天期') ||
    n.toUpperCase().includes('TLT') ||
    longBondTickers.includes(s)
  );
};

const normalizeDateStr = (raw) => {
  if (!raw) return '';
  const parts = String(raw).trim().split(/[\/\-]/);
  if (parts.length >= 3) {
    return `${parts[0]}-${parts[1].padStart(2, '0')}-${parts[2].substring(0, 2).padStart(2, '0')}`;
  }
  return String(raw).trim().replace(/\//g, '-');
};

const SHARE_EPSILON = 1e-6;
const calcSellShares = (totalShares, ratio, isUS = false) => {
  const total = Number(totalShares) || 0;
  if (total <= SHARE_EPSILON || ratio <= 0) return 0;
  if (ratio >= 0.999) {
    return isUS ? parseFloat(total.toFixed(4)) : Math.round(total);
  }
  if (isUS) {
    const raw = parseFloat((total * ratio).toFixed(4));
    return Math.min(parseFloat(total.toFixed(4)), raw > 0 ? raw : parseFloat(total.toFixed(4)));
  }
  const intTotal = Math.round(total);
  if (intTotal <= 1) return intTotal;
  return Math.min(intTotal, Math.max(1, Math.round(intTotal * ratio)));
};

const formatSharesText = (shares, isUS = false) => {
  const val = Number(shares) || 0;
  if (val <= SHARE_EPSILON) return '0股';
  if (isUS) {
    return `${parseFloat(val.toFixed(4)).toLocaleString('en-US', { maximumFractionDigits: 4 })}股`;
  }
  return `${Math.round(val).toLocaleString('en-US')}股`;
};

const buildExitExecutionPlan = ({
  hasPosition, shares = 0, isUS = false, isCore = true, isBondCore = false, isThemeSatellite = false,
  avgCost = 0, currentPrice = 0, prevClose = 0, ma60 = null, bbu = null,
  hardStopThreshold = -15, recentPeak60d = 0, drawdown60dPct = 0, unrealizedRoiPct = null,
  atrEntryStopPrice = null, atrChannelStopPrice = null
}) => {
  const totalShares = hasPosition ? (Number(shares) || 0) : 0;
  const effectivePrevClose = (prevClose != null && prevClose > 0) ? Number(prevClose) : currentPrice;
  const generalReducePct = isCore ? 20 : 25;
  const tier1Ratio = isBondCore ? 0.35 : 0.25;
  const tier1Pct = isBondCore ? 35 : 25;

  const sellSharesAll = hasPosition ? calcSellShares(totalShares, 1.0, isUS) : 0;
  const sellSharesTier1 = hasPosition ? calcSellShares(totalShares, tier1Ratio, isUS) : 0;
  const sellSharesTier2 = hasPosition ? calcSellShares(totalShares, 0.50, isUS) : 0;
  const sellSharesGeneral = hasPosition ? calcSellShares(totalShares, generalReducePct / 100, isUS) : 0;

  const remainAfterTier1 = Math.max(0, totalShares - sellSharesTier1);
  const remainAfterTier2 = Math.max(0, totalShares - sellSharesTier2);
  const remainAfterGeneral = Math.max(0, totalShares - sellSharesGeneral);

  const hardStopPrice = (hasPosition && avgCost > 0) ? avgCost * (1 + hardStopThreshold / 100) : null;
  const drawdown20Price = (hasPosition && recentPeak60d > 0) ? recentPeak60d * 0.80 : null;
  const validMa60 = (ma60 != null && ma60 > 0) ? Number(ma60) : null;
  const validBbu = (bbu != null && bbu > 0) ? Number(bbu) : null;

  const hardStopEffectivePrice = (hardStopPrice !== null && validMa60 !== null) ? Math.min(hardStopPrice, validMa60) : hardStopPrice;
  const drawdown20EffectivePrice = (drawdown20Price !== null && validMa60 !== null) ? Math.min(drawdown20Price, validMa60) : drawdown20Price;

  let activeEmergencyTriggerPrice = hardStopEffectivePrice;
  let activeEmergencyReason = `成本${hardStopThreshold}%硬停損`;
  if (hasPosition && !isCore) {
    const hitHard = (unrealizedRoiPct !== null && unrealizedRoiPct <= hardStopThreshold && validMa60 !== null && currentPrice < validMa60);
    const hitDD20 = (drawdown60dPct <= -20 && validMa60 !== null && currentPrice < validMa60);
    if (hitHard) {
      activeEmergencyTriggerPrice = hardStopEffectivePrice;
      activeEmergencyReason = `成本${hardStopThreshold}%硬停損且破MA60`;
    } else if (hitDD20) {
      activeEmergencyTriggerPrice = drawdown20EffectivePrice;
      activeEmergencyReason = `近60日回落-20%且破MA60`;
    } else if (hardStopEffectivePrice !== null && drawdown20EffectivePrice !== null) {
      activeEmergencyTriggerPrice = Math.max(hardStopEffectivePrice, drawdown20EffectivePrice);
    } else {
      activeEmergencyTriggerPrice = hardStopEffectivePrice || drawdown20EffectivePrice;
    }
  }

  let activeAtrTriggerPrice = atrEntryStopPrice;
  let activeAtrReason = '成本ATR停損價';
  if (hasPosition && isThemeSatellite) {
    const hitEntry = atrEntryStopPrice !== null && currentPrice <= atrEntryStopPrice;
    const hitChannel = atrChannelStopPrice !== null && currentPrice <= atrChannelStopPrice && unrealizedRoiPct !== null && unrealizedRoiPct < 10;
    if (hitEntry) {
      activeAtrTriggerPrice = atrEntryStopPrice;
      activeAtrReason = '成本ATR停損價';
    } else if (hitChannel) {
      activeAtrTriggerPrice = atrChannelStopPrice;
      activeAtrReason = '波段ATR通道停損價';
    } else if (atrEntryStopPrice !== null && atrChannelStopPrice !== null && unrealizedRoiPct !== null && unrealizedRoiPct < 10) {
      activeAtrTriggerPrice = Math.max(atrEntryStopPrice, atrChannelStopPrice);
      activeAtrReason = activeAtrTriggerPrice === atrChannelStopPrice ? '波段ATR通道停損價' : '成本ATR停損價';
    }
  }

  const generalReduceMinPrice = effectivePrevClose;
  const generalReduceRefHighPrice = (validBbu !== null && validBbu > effectivePrevClose) ? validBbu : null;

  return {
    hasPosition, isUS, totalShares,
    totalSharesText: formatSharesText(totalShares, isUS),
    sellSharesAll, sellAllText: formatSharesText(sellSharesAll, isUS),
    tier1Pct,sellSharesTier1, sellTier1Text: formatSharesText(sellSharesTier1, isUS),
    remainAfterTier1, remainAfterTier1Text: formatSharesText(remainAfterTier1, isUS),
    sellSharesTier2, sellTier2Text: formatSharesText(sellSharesTier2, isUS),
    remainAfterTier2, remainAfterTier2Text: formatSharesText(remainAfterTier2, isUS),
    generalReducePct, sellSharesGeneral, sellGeneralText: formatSharesText(sellSharesGeneral, isUS),
    remainAfterGeneral, remainAfterGeneralText: formatSharesText(remainAfterGeneral, isUS),
    hardStopPrice, hardStopEffectivePrice,
    drawdown20Price, drawdown20EffectivePrice,
    activeEmergencyTriggerPrice, activeEmergencyReason,
    activeAtrTriggerPrice, activeAtrReason,
    generalReduceMinPrice, generalReduceRefHighPrice
  };
};

const parseTradeDirection = (rawDirection, rawShares, rawStrategy) => {
  const dirText = String(rawDirection || '').trim().toUpperCase();
  const stratText = String(rawStrategy || '').trim().toUpperCase();
  const combined = `${dirText} ${stratText}`;

  if (
    dirText === 'SELL_ALL' || dirText === 'CLEAR' || dirText === 'EXIT' ||
    dirText.includes('出清') || dirText.includes('清倉') ||
    stratText.includes('出清') || stratText.includes('清倉') ||
    stratText.includes('SELL_ALL') || stratText.includes('鎖利3') ||
    stratText.includes('第三層') || stratText.includes('ATR停損') ||
    stratText.includes('硬停損')
  ) {
    return 'SELL_ALL';
  }

  if (
    dirText === 'REDUCE' || dirText === 'SELL' ||
    dirText.includes('減碼') || dirText.includes('賣出') ||
    dirText.includes('鎖利') || dirText.includes('停利') ||
    rawShares < 0 ||
    combined.includes('減碼') || combined.includes('賣出') ||
    combined.includes('鎖利1') || combined.includes('鎖利2') ||
    combined.includes('第一層') || combined.includes('第二層') ||
    combined.includes('TIER1') || combined.includes('TIER2')
  ) {
    return 'REDUCE';
  }

  return 'BUY';
};

const detectTrailingTierFromText = (rawDirection, rawStrategy) => {
  const text = `${String(rawDirection || '')} ${String(rawStrategy || '')}`.toUpperCase();
  return {
    isTier1: text.includes('鎖利1') || text.includes('鎖利第一層') || text.includes('第一層鎖利') || text.includes('第一道鎖利') || text.includes('減碼25') || text.includes('減碼35') || text.includes('TIER1') || text.includes('T1鎖利'),
    isTier2: text.includes('鎖利2') || text.includes('鎖利第二層') || text.includes('第二層鎖利') || text.includes('第二道鎖利') || text.includes('減碼50') || text.includes('TIER2') || text.includes('T2鎖利')
  };
};

// V58.4：移動加權平均帳本閉環引擎（完整支援「現金/高利率定存」加總與外幣即時換匯）
const computePortfolioLedger = (rows = [], pricesMap = {}, extraMap = {}, feeDiscount = 1) => {
  const currentUsdRate = pricesMap['TWD=X'] || 30;
  const currentMonthPrefix = getTodayDate().substring(0, 7);
  const bySymbol = new Map();

  rows.forEach((item, index) => {
    const symbol = String(item['標的'] || '').trim();
    if (!symbol) return;
    const category = String(item['類別'] || '股票').trim();
    const isCashDeposit = isCashOrDeposit(category, symbol);
    const rawDate = normalizeDateStr(item['日期']);
    const dirKey = ['方向', '方向 (選填)', '方向(選填)', '交易方向', '買賣', '動作']
      .find(k => item[k] !== undefined && String(item[k]).trim() !== '')
      || Object.keys(item).find(k => String(k || '').trim().includes('方向'));
    const rawDir = dirKey ? item[dirKey] : '';
    const strat = String(item['策略'] || '').trim();
    let rawShares = parseFloat(item['股數']) || 0;
    let priceRaw = Math.abs(parseFloat(item['價格']) || 0);
    const amountRaw = Math.abs(parseFloat(item['金額']) || 0);
    const direction = parseTradeDirection(rawDir, rawShares, strat);

    // 現金/高利率定存防呆：若僅填「金額」未填價格或股數，自動以單價 1、股數=金額 計算
    if (isCashDeposit) {
      if (Math.abs(rawShares) <= SHARE_EPSILON && priceRaw <= 0 && amountRaw > 0) {
        rawShares = amountRaw;
        priceRaw = 1;
      } else if (Math.abs(rawShares) > SHARE_EPSILON && priceRaw <= 0 && amountRaw > 0) {
        priceRaw = amountRaw / Math.abs(rawShares);
      } else if (Math.abs(rawShares) <= SHARE_EPSILON && priceRaw > 0) {
        rawShares = 1;
      }
    }

    if (!bySymbol.has(symbol)) bySymbol.set(symbol, []);
    bySymbol.get(symbol).push({
      ...item,
      id: index,
      dateStr: rawDate,
      rawDir,
      strat,
      direction,
      rawShares,
      absShares: Math.abs(rawShares),
      priceRaw,
      amountRaw
    });
  });

  const dirOrder = { BUY: 0, REDUCE: 1, SELL_ALL: 2 };
  const ledgerMap = {};
  const activeHoldings = [];
  const clearedHoldings = [];
  let totalRealizedPnlTwd = 0;

  bySymbol.forEach((txList, symbol) => {
    const sorted = [...txList].sort((a, b) => {
      if (a.dateStr !== b.dateStr) return a.dateStr.localeCompare(b.dateStr);
      if (dirOrder[a.direction] !== dirOrder[b.direction]) return dirOrder[a.direction] - dirOrder[b.direction];
      return a.id - b.id;
    });

    const sample = sorted[sorted.length - 1];
    const category = sample['類別'] || '股票';
    const name = sample['名稱'] || symbol;
    const isCashDeposit = isCashOrDeposit(category, symbol);
    const cashCurrency = isCashDeposit ? getCashCurrencyCode(symbol) : null;
    const isForeignCash = Boolean(isCashDeposit && cashCurrency && cashCurrency !== 'TWD');
    const isTD = Boolean(isCashDeposit && cashCurrency);
    const isUS = isUsAsset(symbol) || isForeignCash;

    let fxRate = 1;
    let fxTicker = null;
    let currentPriceRaw = sample.priceRaw;
    if (isForeignCash) {
      fxTicker = cashCurrency === 'USD' ? 'TWD=X' : `${cashCurrency}TWD=X`;
      fxRate = pricesMap[fxTicker] || (cashCurrency === 'USD' ? currentUsdRate : 1);
      currentPriceRaw = 1;
    } else if (isCashDeposit) {
      fxRate = 1;
      currentPriceRaw = 1;
    } else if (isUS) {
      fxRate = currentUsdRate;
      currentPriceRaw = pricesMap?.[symbol] || sample.priceRaw;
    } else {
      fxRate = 1;
      currentPriceRaw = pricesMap?.[symbol] || sample.priceRaw;
    }

    const state = {
      symbol,
      name,
      category,
      isUS,
      isTD,
      isCashDeposit,
      isForeignCash,
      shares: 0,
      costBasisRaw: 0,
      costBasisTwd: 0,
      avgCostRaw: 0,
      avgCostTwd: 0,
      realizedPnlRaw: 0,
      realizedPnlTwd: 0,
      hasPosition: false,
      waveCount: 0,
      waveStartDate: '',
      lastBuyDate: '',
      lastSellDate: '',
      lastClearedDate: '',
      latestTxDate: sample['日期'] || '',
      tier1Executed: false,
      tier1ExecutedDate: '',
      tier2Executed: false,
      tier2ExecutedDate: '',
      hasBoughtThisMonth: false,
      maxPriceThisMonth: 0,
      addOnCountThisMonth: 0,
      transactions: sorted
    };

    sorted.forEach(r => {
      if (r.direction === 'BUY') {
        if (r.absShares <= 0) return;
        if (state.shares <= SHARE_EPSILON) {
          state.waveCount += 1;
          state.waveStartDate = r.dateStr;
          state.lastBuyDate = '';
          state.tier1Executed = false;
          state.tier1ExecutedDate = '';
          state.tier2Executed = false;
          state.tier2ExecutedDate = '';
        }
        state.shares += r.absShares;
        state.costBasisRaw += (r.priceRaw * r.absShares);
        state.costBasisTwd += (r.amountRaw > 0 ? r.amountRaw : (r.priceRaw * r.absShares * fxRate));
        state.avgCostRaw = state.shares > SHARE_EPSILON ? (state.costBasisRaw / state.shares) : 0;
        state.avgCostTwd = state.shares > SHARE_EPSILON ? (state.costBasisTwd / state.shares) : 0;
        if (r.dateStr && (!state.lastBuyDate || r.dateStr > state.lastBuyDate)) {
          state.lastBuyDate = r.dateStr;
        }
        if (r.dateStr && r.dateStr.startsWith(currentMonthPrefix) && !isCashDeposit) {
          if (r.strat === '基礎買入' || r.strat.includes('基礎')) state.hasBoughtThisMonth = true;
          if (r.priceRaw > state.maxPriceThisMonth) state.maxPriceThisMonth = r.priceRaw;
          if (r.strat && !r.strat.includes('基礎') && r.strat !== '定存') state.addOnCountThisMonth += 1;
        }
      } else {
        if (state.shares <= SHARE_EPSILON) return;
        let sellQty = r.absShares;
        if (r.direction === 'SELL_ALL' && (sellQty <= 0 || sellQty >= state.shares)) {
          sellQty = state.shares;
        } else {
          sellQty = Math.min(sellQty, state.shares);
        }
        if (sellQty <= 0) return;

        const sellRatio = sellQty / state.shares;
        const soldCostRaw = state.costBasisRaw * sellRatio;
        const soldCostTwd = state.costBasisTwd * sellRatio;
        const proceedsRaw = r.priceRaw * sellQty;
        const proceedsTwd = r.amountRaw > 0 ? r.amountRaw : (proceedsRaw * fxRate);

        state.realizedPnlRaw += (proceedsRaw - soldCostRaw);
        state.realizedPnlTwd += (proceedsTwd - soldCostTwd);
        state.shares = Math.max(0, state.shares - sellQty);
        state.costBasisRaw = Math.max(0, state.costBasisRaw - soldCostRaw);
        state.costBasisTwd = Math.max(0, state.costBasisTwd - soldCostTwd);
        if (r.dateStr) state.lastSellDate = r.dateStr;

        const tierFlags = detectTrailingTierFromText(r.rawDir, r.strat);
        if (tierFlags.isTier1) {
          state.tier1Executed = true;
          state.tier1ExecutedDate = r.dateStr || state.tier1ExecutedDate;
        }
        if (tierFlags.isTier2) {
          state.tier2Executed = true;
          state.tier2ExecutedDate = r.dateStr || state.tier2ExecutedDate;
        }

        if (state.shares <= SHARE_EPSILON || r.direction === 'SELL_ALL') {
          state.shares = 0;
          state.costBasisRaw = 0;
          state.costBasisTwd = 0;
          state.avgCostRaw = 0;
          state.avgCostTwd = 0;
          state.lastClearedDate = r.dateStr;
          state.waveStartDate = '';
          state.lastBuyDate = '';
          state.tier1Executed = false;
          state.tier1ExecutedDate = '';
          state.tier2Executed = false;
          state.tier2ExecutedDate = '';
        } else {
          state.avgCostRaw = state.costBasisRaw / state.shares;
          state.avgCostTwd = state.costBasisTwd / state.shares;
        }
      }
    });

    state.hasPosition = state.shares > SHARE_EPSILON;
    totalRealizedPnlTwd += state.realizedPnlTwd;

    const currentPriceTwd = isCashDeposit && !isForeignCash
      ? (state.hasPosition && state.shares > SHARE_EPSILON ? (state.costBasisTwd / state.shares) : 1)
      : (currentPriceRaw * fxRate);
    const marketValueTwd = !state.hasPosition
      ? 0
      : (isCashDeposit && !isForeignCash ? state.costBasisTwd : (state.shares * currentPriceTwd));

    const assetType = detectAssetType(symbol, name, category);
    let taxRate = 0;
    let feeRate = 0;
    if (!isUS && !isCashDeposit && state.hasPosition) {
      feeRate = 0.001425 * feeDiscount;
      if (assetType === 'ETF') taxRate = 0.001;
      else if (assetType === 'BOND') taxRate = 0;
      else taxRate = 0.003;
    }
    const estimateFee = state.hasPosition ? Math.round(marketValueTwd * feeRate) : 0;
    const estimateTax = state.hasPosition ? Math.round(marketValueTwd * taxRate) : 0;
    const grossProfit = state.hasPosition ? (marketValueTwd - state.costBasisTwd) : 0;
    const netProfit = state.hasPosition ? (grossProfit - estimateFee - estimateTax) : 0;
    const roi = (state.hasPosition && state.costBasisTwd > 0) ? (netProfit / state.costBasisTwd) : 0;

    const holdingEntry = {
      ...sample,
      標的: symbol,
      名稱: name,
      類別: category,
      日期: state.latestTxDate,
      isUS,
      isTD,
      isCashDeposit,
      isForeignCash,
      hasPosition: state.hasPosition,
      shares: state.shares,
      costBasis: state.costBasisTwd,
      costBasisRaw: state.costBasisRaw,
      buyPrice: isUS ? state.avgCostRaw : state.avgCostTwd,
      buyPriceRaw: state.avgCostRaw,
      currentPrice: isUS ? currentPriceRaw : currentPriceTwd,
      currentPriceRaw: isCashDeposit && !isForeignCash ? currentPriceTwd : currentPriceRaw,
      marketValue: marketValueTwd,
      grossProfit,
      estimateFee,
      estimateTax,
      profitLoss: netProfit,
      roi,
      realizedPnlRaw: state.realizedPnlRaw,
      realizedPnlTwd: state.realizedPnlTwd,
      waveCount: state.waveCount,
      waveStartDate: state.waveStartDate,
      lastBuyDate: state.lastBuyDate,
      lastSellDate: state.lastSellDate,
      lastClearedDate: state.lastClearedDate,
      tier1Executed: state.tier1Executed,
      tier1ExecutedDate: state.tier1ExecutedDate,
      tier2Executed: state.tier2Executed,
      tier2ExecutedDate: state.tier2ExecutedDate,
      hasBoughtThisMonth: state.hasBoughtThisMonth,
      maxPriceThisMonth: state.maxPriceThisMonth,
      addOnCountThisMonth: state.addOnCountThisMonth,
      isRealData: !!(pricesMap?.[symbol] || (fxTicker && pricesMap?.[fxTicker])),
      priceDate: extraMap[symbol]?.dateStr,
      priceSource: extraMap[symbol]?.priceSource || (isForeignCash ? `匯率(${fxRate.toFixed(2)})` : (isCashDeposit ? '本金' : undefined))
    };

    ledgerMap[symbol] = state;
    if (state.hasPosition) activeHoldings.push(holdingEntry);
    else clearedHoldings.push(holdingEntry);
  });

  return { ledgerMap, activeHoldings, clearedHoldings, totalRealizedPnlTwd };
};

// 動態波動度濾網 (Volatility-Adjusted Sizing)：VIX > 25 時自動將金字塔加碼間距擴大 1.5 倍
const getVolatilityFilter = (m) => {
  const vixVal = m?.vix?.value != null ? Number(m.vix.value) : null;
  const isHighVol = vixVal !== null && vixVal > 25;
  const multiplier = isHighVol ? 1.5 : 1.0;
  const baseTiers = [5, 10, 15];
  const adjustedTiers = baseTiers.map(t => Number((t * multiplier).toFixed(1)));
  return { vixVal, isHighVol, multiplier, adjustedTiers };
};

// 殖利率動量變化率 (Yield Momentum ROC) 遲滯狀態機 ＋ 動態利差補償濾網
const evaluateMacroRegimeFilters = (m, prevYieldRocPaused = false) => {
  const y10Val = m?.us10Y?.value != null ? Number(m.us10Y.value) : null;
  const roc5dBps = m?.us10Y?.roc5dBps != null ? Number(m.us10Y.roc5dBps) : null;
  const spreadVal = m?.spread10Y2Y?.value != null ? Number(m.spread10Y2Y.value) : null;
  const spreadDelta5dBps = m?.spread10Y2Y?.delta5dBps != null ? Number(m.spread10Y2Y.delta5dBps) : null;
  const unrateVal = m?.usUnrate?.value != null ? Number(m.usUnrate.value) : null;
  const sahmValue = m?.usUnrate?.sahmValue != null ? Number(m.usUnrate.sahmValue) : null;
  const isSahmTriggered = m?.usUnrate?.isSahmTriggered === true || (sahmValue !== null && sahmValue >= 0.5);
  const vixVal = m?.vix?.value != null ? Number(m.vix.value) : null;
  const vixPeak20d = m?.vix?.peak20d != null ? Number(m.vix.peak20d) : null;
  const vixRetreatPct = m?.vix?.retreatPct != null
    ? Number(m.vix.retreatPct)
    : (vixVal !== null && vixPeak20d !== null && vixPeak20d > 0 ? ((vixVal - vixPeak20d) / vixPeak20d) * 100 : null);

  let isYieldRocPaused = prevYieldRocPaused;
  let yieldRocStatusText = '斜率平穩 (正常)';
  if (roc5dBps !== null) {
    if (roc5dBps > 25) {
      isYieldRocPaused = true;
      yieldRocStatusText = `急升 +${roc5dBps.toFixed(1)} bps (>+25 暫緩加碼)`;
    } else if (prevYieldRocPaused) {
      if (roc5dBps <= 10) {
        isYieldRocPaused = false;
        yieldRocStatusText = `已回落至 ${roc5dBps >= 0 ? '+' : ''}${roc5dBps.toFixed(1)} bps (<=+10 斜率走平解鎖)`;
      } else {
        isYieldRocPaused = true;
        yieldRocStatusText = `過渡區間 +${roc5dBps.toFixed(1)} bps (待 <=+10 解鎖)`;
      }
    } else {
      isYieldRocPaused = false;
      yieldRocStatusText = `${roc5dBps >= 0 ? '+' : ''}${roc5dBps.toFixed(1)} bps (斜率平穩)`;
    }
  } else if (!prevYieldRocPaused) {
    yieldRocStatusText = '無 5 日歷史數據';
  }

  const y2Delta5dBps = (roc5dBps !== null && spreadDelta5dBps !== null) ? (roc5dBps - spreadDelta5dBps) : null;
  let spreadRegime = 'NEUTRAL';
  let spreadRegimeLabel = '曲線平穩';
  let spreadSpacingMultiplier = 1.0;

  if (spreadDelta5dBps !== null && spreadDelta5dBps > 0 && roc5dBps !== null) {
    if (roc5dBps > 0) {
      spreadRegime = 'BEAR_STEEPENER';
      spreadRegimeLabel = '熊陡情境 (間距1.2x)';
      spreadSpacingMultiplier = 1.2;
    } else if (y2Delta5dBps !== null && y2Delta5dBps < 0 && y2Delta5dBps < roc5dBps) {
      spreadRegime = 'BULL_STEEPENER';
      spreadRegimeLabel = '牛陡情境 (降息陡峭化)';
      spreadSpacingMultiplier = 1.0;
    }
  } else if (spreadVal !== null && spreadVal > 0 && y10Val !== null && y10Val >= 4.5 && spreadDelta5dBps !== null && spreadDelta5dBps >= 0) {
    spreadRegime = 'BEAR_STEEPENER';
    spreadRegimeLabel = '高利率熊陡結構 (間距1.2x)';
    spreadSpacingMultiplier = 1.2;
  }

  const jobFilterPass = unrateVal !== null && unrateVal < 4.5 && !isSahmTriggered;
  const vixRetreatPass = vixRetreatPct !== null && vixRetreatPct <= -10 && (vixVal === null || vixVal < 30);
  const equityBullSteepAllowed = jobFilterPass || vixRetreatPass;

  return {
    y10Val, roc5dBps, isYieldRocPaused, yieldRocStatusText,
    spreadVal, spreadDelta5dBps, y2Delta5dBps,
    spreadRegime, spreadRegimeLabel, spreadSpacingMultiplier,
    unrateVal, sahmValue, isSahmTriggered,
    vixVal, vixPeak20d, vixRetreatPct,
    jobFilterPass, vixRetreatPass, equityBullSteepAllowed
  };
};

const getAdjustedSizingForProfile = (profileId, macroData, prevYieldRocPaused = false) => {
  const profileMeta = STRATEGY_PROFILES[profileId] || STRATEGY_PROFILES.MARKET_CORE;
  const volFilter = getVolatilityFilter(macroData);
  const regime = evaluateMacroRegimeFilters(macroData, prevYieldRocPaused);
  const effectiveMultiplier = Math.max(volFilter.multiplier, regime.spreadSpacingMultiplier);
  const baseTiers = [5, 10, 15];
  const adjustedTiers = baseTiers.map(t => Number((t * effectiveMultiplier).toFixed(1)));

  let sizingWeight = 1.0;
  let sizingReason = '標準權重 (1.0x)';
  if (regime.spreadRegime === 'BULL_STEEPENER') {
    if (!profileMeta.isEquity) {
      if (regime.y10Val !== null && regime.y10Val >= 4.0) {
        sizingWeight = 1.25;
        sizingReason = '牛陡且10Y>=4.0%債券高息甜蜜區直接加權 (1.25x)';
      } else if (regime.y10Val !== null && regime.y10Val < 4.0) {
        sizingWeight = 1.0;
        sizingReason = '牛陡但10Y<4.0%債息空間收斂，維持標準權重 (1.0x)';
      } else {
        sizingWeight = 1.0;
        sizingReason = '牛陡但缺少10Y殖利率確認，維持標準權重 (1.0x)';
      }
    } else if (regime.equityBullSteepAllowed) {
      sizingWeight = 1.25;
      const passedBy = [
        regime.jobFilterPass ? '就業健全' : null,
        regime.vixRetreatPass ? 'VIX自高點回落' : null
      ].filter(Boolean).join('/');
      sizingReason = `牛陡通過${passedBy}濾網，提高權重 (1.25x)`;
    } else {
      sizingWeight = 1.0;
      sizingReason = '牛陡但未過就業/VIX回落濾網，維持 (1.0x)';
    }
  } else if (regime.spreadRegime === 'BEAR_STEEPENER') {
    sizingReason = `熊陡間距擴大 1.2x (目前綜合 ${effectiveMultiplier.toFixed(1)}x)`;
  } else if (volFilter.isHighVol) {
    sizingReason = `VIX>25 間距擴大 1.5x`;
  }

  return { volFilter, regime, effectiveMultiplier, adjustedTiers, sizingWeight, sizingReason };
};

const evaluateRightSideConfirmation = ({ chartData = [], s1ThresholdPct = 5, persistedState = null, latestBuyDate = null, lastClearedDate = null }) => {
  if (!Array.isArray(chartData) || chartData.length < 2) {
    return {
      status: 'IDLE', pendingBuy: false, triggerDate: null, triggerPrice: null,
      triggerDrawdownPct: 0, firstConfirmDate: null, confirmReasons: [],
      referencePeakPrice: 0, recentLowPrice: 0, currentDrawdownPct: 0,
      s1ThresholdPct, effectiveResetDate: '', shouldAutoResetAfterBuy: false
    };
  }

  const manualResetDate = persistedState?.lastResetDate || null;
  const effectiveResetDate = [latestBuyDate, lastClearedDate, manualResetDate].filter(Boolean).sort().pop() || null;

  const recent60 = chartData.slice(-60);
  const referencePeakPrice = Math.max(...recent60.map(d => d.high || d.close || 0), 0);
  const latestBar = chartData[chartData.length - 1];
  const latestClose = latestBar.close ?? 0;
  const currentDrawdownPct = referencePeakPrice > 0 ? ((latestClose - referencePeakPrice) / referencePeakPrice) * 100 : 0;

  const lookback = Math.min(20, chartData.length - 1);
  const startIdx = Math.max(1, chartData.length - lookback);

  let waveActive = false;
  let triggerDate = null;
  let triggerDrawdownPct = 0;
  let lowestLowInWave = Infinity;
  let firstConfirmDate = null;
  let confirmReasons = [];

  for (let i = startIdx; i < chartData.length; i++) {
    const bar = chartData[i];
    const prevBar = chartData[i - 1];
    const barDate = bar.date || '';
    const barClose = bar.close ?? 0;
    const barOpen = bar.open ?? barClose;
    const barLow = bar.low ?? barClose;
    const prevLow = prevBar.low ?? prevBar.close ?? 0;

    // 買入日、出清歸零日或手動重置日（含當日與之前）自動重置右側波段
    if (effectiveResetDate && barDate && barDate <= effectiveResetDate) {
      waveActive = false; triggerDate = null; triggerDrawdownPct = 0;
      lowestLowInWave = Infinity; firstConfirmDate = null; confirmReasons = [];
      continue;
    }

    const peakStart = Math.max(0, i - 59);
    let rollingPeak = 0;
    for (let p = peakStart; p <= i; p++) {
      const ph = chartData[p].high || chartData[p].close || 0;
      if (ph > rollingPeak) rollingPeak = ph;
    }

    const ddClose = rollingPeak > 0 ? ((barClose - rollingPeak) / rollingPeak) * 100 : 0;
    const ddLow = rollingPeak > 0 ? ((barLow - rollingPeak) / rollingPeak) * 100 : 0;
    const deepestDd = Math.min(ddClose, ddLow);

    const condMA5 = bar.MA5 != null && bar.MA5 > 0 && barClose >= bar.MA5;
    const condNoNewLowRedK = barLow >= prevLow && barClose > barOpen;
    const reasons = [];
    if (condMA5) reasons.push(`站上MA5(${bar.MA5.toFixed(2)})`);
    if (condNoNewLowRedK) reasons.push(`不破前低(${prevLow.toFixed(2)})收紅K`);

    if (!waveActive) {
      if (deepestDd <= -s1ThresholdPct) {
        waveActive = true;
        triggerDate = barDate;
        triggerDrawdownPct = deepestDd;
        lowestLowInWave = barLow;
        firstConfirmDate = null;
        confirmReasons = [];
        if (condMA5 && condNoNewLowRedK) {
          firstConfirmDate = barDate;
          confirmReasons = reasons;
        }
      }
    } else {
      if (barLow < lowestLowInWave) {
        lowestLowInWave = barLow;
        triggerDrawdownPct = Math.min(triggerDrawdownPct, deepestDd);
        if (firstConfirmDate) {
          firstConfirmDate = null;
          confirmReasons = [];
        }
      } else if (!firstConfirmDate && (condMA5 || condNoNewLowRedK)) {
        firstConfirmDate = barDate;
        confirmReasons = reasons;
      } else if (firstConfirmDate && ddClose > -s1ThresholdPct * 0.3) {
        waveActive = false; triggerDate = null; triggerDrawdownPct = 0;
        lowestLowInWave = Infinity; firstConfirmDate = null; confirmReasons = [];
      }
    }
  }

  let status = 'IDLE';
  if (waveActive) {
    if (firstConfirmDate === latestBar.date) status = 'CONFIRMED_BUY';
    else if (firstConfirmDate && firstConfirmDate < latestBar.date) status = 'ALREADY_TRIGGERED';
    else status = 'WAITING';
  }

  const recentLowPrice = lowestLowInWave < Infinity ? lowestLowInWave : 0;
  return {
    status,
    pendingBuy: status === 'WAITING' || status === 'CONFIRMED_BUY',
    triggerDate,
    triggerPrice: recentLowPrice || latestClose,
    triggerDrawdownPct,
    firstConfirmDate,
    confirmReasons,
    referencePeakPrice,
    recentLowPrice,
    currentDrawdownPct,
    s1ThresholdPct,
    effectiveResetDate: effectiveResetDate || '',
    shouldAutoResetAfterBuy: status === 'CONFIRMED_BUY'
  };
};

const evaluatePositionRiskControls = ({
  symbol = '', name = '', etfPremiumPct = null,
  currentPrice, avgCost, ma60, atr20 = null, chartData = [],
  hasPosition = true, shares = 0, isUS = false, prevClose = null, bbu = null,
  waveStartDate = null, earliestBuyDate = null,
  latestBuyDate = null, lastClearedDate = null, us10YVal = null,
  isCore = true, profileId = null, macroData = null,
  prevYieldRocPaused = false, persistedRightSideState = null,
  ledgerTier1Executed = false, ledgerTier1Date = '',
  ledgerTier2Executed = false, ledgerTier2Date = '',
  manualTrailingExec = null
}) => {
  const effectiveProfileId = normalizeStrategyProfile(profileId) || (isCore ? 'MARKET_CORE' : 'THEME_SATELLITE');
  const profileMeta = STRATEGY_PROFILES[effectiveProfileId] || STRATEGY_PROFILES.MARKET_CORE;
  const effectiveIsCore = profileMeta.type === 'CORE';
  const isBondCore = effectiveProfileId === 'BOND_CORE';
  const isLongBond = isBondCore && isLongTermBond(name, symbol);
  const isThemeSatellite = effectiveProfileId === 'THEME_SATELLITE';

  const parsed10Y = (us10YVal !== null && us10YVal !== undefined && !isNaN(Number(us10YVal)))
    ? Number(us10YVal)
    : (macroData?.us10Y?.value != null ? Number(macroData.us10Y.value) : null);

  const isHighRateEnv = parsed10Y !== null && parsed10Y > 4.5;
  const hardStopThreshold = isHighRateEnv ? -12 : -15;
  const belowMA60 = ma60 != null && ma60 > 0 && currentPrice > 0 && currentPrice < ma60;
  const isAddOnFrozen = isHighRateEnv && belowMA60;

  const sizingInfo = getAdjustedSizingForProfile(effectiveProfileId, macroData, prevYieldRocPaused);
  const s1ThresholdPct = sizingInfo.adjustedTiers[0] || 5;
  const effectiveAvgCost = hasPosition ? avgCost : 0;
  const effectiveWaveStart = hasPosition ? (waveStartDate || earliestBuyDate || '') : '';
  const unrealizedRoiPct = (hasPosition && effectiveAvgCost > 0 && currentPrice > 0)
    ? ((currentPrice - effectiveAvgCost) / effectiveAvgCost) * 100
    : null;

  const recent60 = chartData.slice(-60);
  const recentPeak60d = recent60.length > 0 ? Math.max(...recent60.map(d => d.high || d.close || 0), currentPrice || 0) : (currentPrice || 0);
  const drawdown60dPct = (recentPeak60d > 0 && currentPrice > 0) ? ((currentPrice - recentPeak60d) / recentPeak60d) * 100 : 0;

  // 本波段高點嚴格以 waveStartDate 起算，空手時歸零
  let wavePeakPrice = 0;
  let peakRoiPct = null;
  let waveDrawdownPct = 0;
  if (hasPosition) {
    let waveCandles = chartData;
    if (effectiveWaveStart && chartData.length > 0) {
      const filtered = chartData.filter(d => d.date && d.date >= effectiveWaveStart);
      if (filtered.length > 0) waveCandles = filtered;
    }
    wavePeakPrice = waveCandles.length > 0
      ? Math.max(...waveCandles.map(d => d.high || d.close || 0), currentPrice || 0)
      : (currentPrice || 0);
    peakRoiPct = (effectiveAvgCost > 0 && wavePeakPrice > 0) ? ((wavePeakPrice - effectiveAvgCost) / effectiveAvgCost) * 100 : null;
    waveDrawdownPct = (wavePeakPrice > 0 && currentPrice > 0) ? ((currentPrice - wavePeakPrice) / wavePeakPrice) * 100 : 0;
  }

  // 鎖利已執行合併（帳本紀錄 OR 本波段手動標記）
  const manualT1Valid = Boolean(
    hasPosition && manualTrailingExec?.tier1Date &&
    (!effectiveWaveStart || manualTrailingExec.tier1Date >= effectiveWaveStart)
  );
  const manualT2Valid = Boolean(
    hasPosition && manualTrailingExec?.tier2Date &&
    (!effectiveWaveStart || manualTrailingExec.tier2Date >= effectiveWaveStart)
  );
  const tier1AlreadyDone = hasPosition && (ledgerTier1Executed || manualT1Valid);
  const tier1ExecutedDate = tier1AlreadyDone ? (ledgerTier1Date || (manualT1Valid ? manualTrailingExec.tier1Date : '')) : '';
  const tier2AlreadyDone = hasPosition && (ledgerTier2Executed || manualT2Valid);
  const tier2ExecutedDate = tier2AlreadyDone ? (ledgerTier2Date || (manualT2Valid ? manualTrailingExec.tier2Date : '')) : '';

  const latestAtr = (atr20 != null && atr20 > 0)
    ? atr20
    : (chartData.length > 0 ? chartData[chartData.length - 1].ATR20 : null);
  const atr20Pct = (latestAtr != null && latestAtr > 0 && currentPrice > 0) ? (latestAtr / currentPrice) * 100 : null;
  const atrStopMultiplier = isHighRateEnv ? 2.0 : 2.5;
  const atrEntryStopPrice = (hasPosition && effectiveAvgCost > 0 && latestAtr != null && latestAtr > 0) ? Math.max(0, effectiveAvgCost - atrStopMultiplier * latestAtr) : null;
  const atrChannelStopPrice = (hasPosition && wavePeakPrice > 0 && latestAtr != null && latestAtr > 0) ? Math.max(0, wavePeakPrice - atrStopMultiplier * latestAtr) : null;

  const tier1DrawdownThreshold = (isThemeSatellite && atr20Pct !== null)
    ? Math.max(8, Number((2 * atr20Pct).toFixed(2)))
    : 8;
  const isTrailingTier1Armed = hasPosition && isThemeSatellite && peakRoiPct !== null && peakRoiPct >= 20;
  const trailingTier1ArmPrice = effectiveAvgCost > 0 ? effectiveAvgCost * 1.20 : 0;
  const trailingTier1ReducePrice = wavePeakPrice > 0 ? wavePeakPrice * (1 - tier1DrawdownThreshold / 100) : 0;

  // V58.5：債券型核心 (BOND_CORE) 方案 B — 兩段式減碼並保留核心領息底倉
  const bondTrailingArmPct = isLongBond ? 18 : 10;
  const bondTier1DrawdownPct = isLongBond ? 6 : 4;
  const bondTier2DrawdownPct = isLongBond ? 10 : 7;
  const bondGeneralRoiPct = isLongBond ? 12 : 8;
  const bondGeneralBiasPct = isLongBond ? 4.0 : 2.5;
  const bondGeneralPremPct = isLongBond ? 1.5 : 1.0;
  const isBondYieldLow = parsed10Y !== null && parsed10Y < 3.5;

  const isBondTrailingArmed = hasPosition && isBondCore && peakRoiPct !== null && peakRoiPct >= bondTrailingArmPct;
  const bondTrailingArmPrice = effectiveAvgCost > 0 ? effectiveAvgCost * (1 + bondTrailingArmPct / 100) : 0;
  const bondTier1ReducePrice = wavePeakPrice > 0 ? wavePeakPrice * (1 - bondTier1DrawdownPct / 100) : 0;
  const bondTier2ReducePrice = wavePeakPrice > 0 ? wavePeakPrice * (1 - bondTier2DrawdownPct / 100) : 0;

  const isBondTrailingReduceTier2 = hasPosition && isBondCore && isBondTrailingArmed && !tier2AlreadyDone && waveDrawdownPct <= -bondTier2DrawdownPct;
  const isBondTrailingReduceTier1 = hasPosition && isBondCore && isBondTrailingArmed && !tier1AlreadyDone && !isBondTrailingReduceTier2 && waveDrawdownPct <= -bondTier1DrawdownPct;
  const isBondCoreBaseProtected = hasPosition && isBondCore && isBondTrailingArmed && tier1AlreadyDone && tier2AlreadyDone;

  // 股票型標的 (MARKET_CORE / THEME_SATELLITE) 高層鎖利 (+35% / -12% / -18%)，與 BOND_CORE 嚴格隔離
  const isTrailingStopArmed = hasPosition && !isBondCore && peakRoiPct !== null && peakRoiPct >= 35;
  const trailingArmPrice = effectiveAvgCost > 0 ? effectiveAvgCost * 1.35 : 0;
  const trailingReducePrice = wavePeakPrice > 0 ? wavePeakPrice * 0.88 : 0;
  const trailingExitAllPrice = wavePeakPrice > 0 ? wavePeakPrice * 0.82 : 0;

  const isTrailingStopExitAll = hasPosition && !isBondCore && isTrailingStopArmed && waveDrawdownPct <= -18;
  const isTrailingStopReduce50 = hasPosition && !isBondCore && isTrailingStopArmed && !tier2AlreadyDone && !isTrailingStopExitAll && waveDrawdownPct <= -12;
  const isTrailingStopReduce25 = hasPosition && isTrailingTier1Armed && !tier1AlreadyDone && !isTrailingStopExitAll && !isTrailingStopReduce50 && waveDrawdownPct <= -tier1DrawdownThreshold;

  const isAtrStopTriggered = hasPosition && isThemeSatellite && latestAtr != null && latestAtr > 0 && effectiveAvgCost > 0 && !isTrailingTier1Armed && !isTrailingStopArmed && (
    (atrEntryStopPrice !== null && currentPrice <= atrEntryStopPrice) ||
    (atrChannelStopPrice !== null && currentPrice <= atrChannelStopPrice && unrealizedRoiPct !== null && unrealizedRoiPct < 10)
  );

  const isEmergencyExit = hasPosition && !effectiveIsCore && ((unrealizedRoiPct !== null && unrealizedRoiPct <= hardStopThreshold && belowMA60) || (drawdown60dPct <= -20 && belowMA60));

  const rightSide = evaluateRightSideConfirmation({
    chartData, s1ThresholdPct, persistedState: persistedRightSideState, latestBuyDate, lastClearedDate
  });

  const latestBar = chartData.length > 0 ? chartData[chartData.length - 1] : null;
  const prevBar = chartData.length > 1 ? chartData[chartData.length - 2] : latestBar;
  const resolvedPrevClose = (prevClose != null && prevClose > 0) ? Number(prevClose) : (prevBar?.close ?? currentPrice);
  const resolvedBbu = (bbu != null && bbu > 0) ? Number(bbu) : (latestBar?.BBU ?? null);

  const exitPlan = buildExitExecutionPlan({
    hasPosition, shares, isUS, isCore: effectiveIsCore, isBondCore, isThemeSatellite,
    avgCost: effectiveAvgCost, currentPrice, prevClose: resolvedPrevClose,
    ma60, bbu: resolvedBbu, hardStopThreshold, recentPeak60d,
    drawdown60dPct, unrealizedRoiPct, atrEntryStopPrice, atrChannelStopPrice
  });

  return {
    profileId: effectiveProfileId, profileMeta, isCore: effectiveIsCore, isBondCore, isLongBond, isThemeSatellite,
    etfPremiumPct,
    hasPosition, shares: hasPosition ? shares : 0, isUS, waveStartDate: effectiveWaveStart, lastClearedDate: lastClearedDate || '',
    us10YVal: parsed10Y, isHighRateEnv, hardStopThreshold, belowMA60, isAddOnFrozen,
    unrealizedRoiPct, recentPeak60d, drawdown60dPct, wavePeakPrice, peakRoiPct, waveDrawdownPct,
    atr20: latestAtr, atr20Pct, atrStopMultiplier, atrEntryStopPrice, atrChannelStopPrice, isAtrStopTriggered,
    tier1DrawdownThreshold, isTrailingTier1Armed, trailingTier1ArmPrice, trailingTier1ReducePrice,
    tier1AlreadyDone, tier1ExecutedDate, isTrailingStopReduce25,
    bondTrailingArmPct, bondTier1DrawdownPct, bondTier2DrawdownPct,
    bondGeneralRoiPct, bondGeneralBiasPct, bondGeneralPremPct, isBondYieldLow,
    isBondTrailingArmed, bondTrailingArmPrice, bondTier1ReducePrice, bondTier2ReducePrice,
    isBondTrailingReduceTier1, isBondTrailingReduceTier2, isBondCoreBaseProtected,
    isTrailingStopArmed, trailingArmPrice, trailingReducePrice, trailingExitAllPrice,
    tier2AlreadyDone, tier2ExecutedDate, isTrailingStopReduce50, isTrailingStopExitAll,
    isEmergencyExit, sizingInfo, rightSide, exitPlan
  };
};

// 目前財經景氣指標儀表板
const EconomicCycleDashboard = ({ macroData, advice, macroLoading, onRefresh, yieldRocPaused }) => {
  const angle = advice.cycleAngle ?? 62;
  const volFilter = getVolatilityFilter(macroData);
  const regime = evaluateMacroRegimeFilters(macroData, yieldRocPaused);
  const us10YVal = macroData?.us10Y?.value != null ? Number(macroData.us10Y.value) : null;
  const isHighRateEnv = us10YVal !== null && us10YVal > 4.5;
  const effectiveMultiplier = Math.max(volFilter.multiplier, regime.spreadSpacingMultiplier);
  const effectiveTiers = [5, 10, 15].map(t => Number((t * effectiveMultiplier).toFixed(1)));

  const pillColorMap = {
    red: 'bg-red-950/90 border-red-500/80 text-red-200 shadow-[0_0_16px_rgba(239,68,68,0.45)]',
    yellow: 'bg-amber-950/90 border-amber-400/80 text-amber-200 shadow-[0_0_16px_rgba(245,158,11,0.45)]',
    green: 'bg-emerald-950/90 border-emerald-400/80 text-emerald-200 shadow-[0_0_16px_rgba(34,197,94,0.45)]',
    purple: 'bg-purple-950/90 border-purple-400/80 text-purple-200 shadow-[0_0_16px_rgba(168,85,247,0.45)]'
  };

  const badgeStyleMap = {
    red: 'bg-red-950/90 text-red-300 border border-red-500/50',
    yellow: 'bg-amber-950/90 text-amber-300 border border-amber-500/50',
    green: 'bg-emerald-950/90 text-emerald-300 border border-emerald-500/50'
  };

  return (
    <div className="bg-gradient-to-b from-[#0a1326] via-[#0d1933] to-[#081020] p-4 sm:p-6 rounded-2xl border border-slate-700/80 shadow-2xl relative overflow-hidden">
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-3 mb-5 border-b border-slate-700/70 pb-3">
        <div>
          <h3 className="text-lg sm:text-2xl font-extrabold text-white tracking-wider flex items-center gap-2">
            <Globe className="w-6 h-6 text-cyan-400" />
            目前財經景氣指標儀表板
          </h3>
          <p className="text-xs text-slate-400 mt-1">
			台股加權：{macroData?.twii?.value ? macroData.twii.value.toLocaleString() : '--'}
					{macroData?.updatedAt ? ` ｜ 更新時間：${macroData.updatedAt}` : ''}
					{macroData?._source ? ` ｜ 來源：${macroData._source}` : ''}
		  </p>
        </div>
        <button
          onClick={onRefresh}
          disabled={macroLoading}
          className="px-3.5 py-1.5 rounded-lg text-xs font-semibold bg-cyan-950/70 hover:bg-cyan-900 text-cyan-200 border border-cyan-500/40 flex items-center gap-1.5 transition-colors disabled:opacity-50"
        >
          <RefreshCw className={`w-3.5 h-3.5 ${macroLoading ? 'animate-spin' : ''}`} />
          {macroLoading ? '更新中...' : '更新總經'}
        </button>
      </div>

      {!macroData && macroLoading ? (
        <div className="flex items-center justify-center py-12 text-slate-400 text-sm">
          <Loader2 className="w-5 h-5 animate-spin mr-2 text-cyan-400" />
          正在載入全球總體經濟與景氣指標...
        </div>
      ) : (
        <div className="space-y-4" >
		{(!macroData?.fedRate || !macroData?.usUnrate || !macroData?.usCpiYoY || !macroData?.spread10Y2Y) && !macroLoading && (
            <div className="bg-amber-950/50 border border-amber-500/50 rounded-xl px-3.5 py-2 text-xs text-amber-200 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
              <span>⚠️ 部分美國總經指標（如 Fed／失業率）尚未取得，建議於「設定」填入 GAS 網址或點擊右側重新補抓。</span>
              <button onClick={onRefresh} className="px-2.5 py-1 rounded bg-amber-600/80 hover:bg-amber-600 text-white font-semibold shrink-0 self-start sm:self-auto">
                重新補抓
              </button>
            </div>
          )}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 sm:gap-6 items-center">
            <div className="lg:col-span-6 flex flex-col items-center justify-center bg-[#0d1a33]/80 border border-slate-600/50 rounded-xl p-4 sm:p-5 overflow-hidden">
              <div className="text-sm sm:text-base font-bold text-slate-200 mb-2 tracking-wider">景氣循環定位</div>
              <div className="w-full max-w-[240px] sm:max-w-[290px] aspect-square flex items-center justify-center">
                <svg viewBox="0 0 320 320" className="w-full h-full">
                  <defs>
                    <radialGradient id="quad-recovery" cx="50%" cy="50%" r="55%">
                      <stop offset="0%" stopColor="#143326" stopOpacity="0.35" />
                      <stop offset="85%" stopColor="#22c55e" stopOpacity="0.7" />
                      <stop offset="100%" stopColor="#86efac" stopOpacity="0.95" />
                    </radialGradient>
                    <radialGradient id="quad-expansion" cx="50%" cy="50%" r="55%">
                      <stop offset="0%" stopColor="#382811" stopOpacity="0.35" />
                      <stop offset="85%" stopColor="#f59e0b" stopOpacity="0.7" />
                      <stop offset="100%" stopColor="#fcd34d" stopOpacity="0.95" />
                    </radialGradient>
                    <radialGradient id="quad-recession" cx="50%" cy="50%" r="55%">
                      <stop offset="0%" stopColor="#3b151a" stopOpacity="0.35" />
                      <stop offset="85%" stopColor="#ef4444" stopOpacity="0.7" />
                      <stop offset="100%" stopColor="#fca5a5" stopOpacity="0.9" />
                    </radialGradient>
                    <radialGradient id="quad-depression" cx="50%" cy="50%" r="55%">
                      <stop offset="0%" stopColor="#27193d" stopOpacity="0.35" />
                      <stop offset="85%" stopColor="#9333ea" stopOpacity="0.7" />
                      <stop offset="100%" stopColor="#d8b4fe" stopOpacity="0.9" />
                    </radialGradient>
                    <filter id="needle-glow" x="-40%" y="-40%" width="180%" height="180%">
                      <feGaussianBlur stdDeviation="3.5" result="blur" />
                      <feMerge>
                        <feMergeNode in="blur" />
                        <feMergeNode in="SourceGraphic" />
                      </feMerge>
                    </filter>
                  </defs>

                  <circle cx="160" cy="160" r="142" fill="none" stroke="#38bdf8" strokeWidth="1" opacity="0.2" />
                  <circle cx="160" cy="160" r="134" fill="none" stroke="#64748b" strokeWidth="1.5" opacity="0.45" />

                  <path d="M 160 160 L 160 32 A 128 128 0 0 0 32 160 Z" fill="url(#quad-recovery)" stroke="#86efac" strokeWidth={advice.cyclePhase === 'RECOVERY' ? 2.5 : 1} opacity={advice.cyclePhase === 'RECOVERY' ? 1 : 0.8} />
                  <path d="M 160 160 L 160 32 A 128 128 0 0 1 288 160 Z" fill="url(#quad-expansion)" stroke="#fcd34d" strokeWidth={advice.cyclePhase === 'EXPANSION' ? 2.5 : 1} opacity={advice.cyclePhase === 'EXPANSION' ? 1 : 0.8} />
                  <path d="M 160 160 L 288 160 A 128 128 0 0 1 160 288 Z" fill="url(#quad-recession)" stroke="#fca5a5" strokeWidth={advice.cyclePhase === 'RECESSION' ? 2.5 : 1} opacity={advice.cyclePhase === 'RECESSION' ? 1 : 0.8} />
                  <path d="M 160 160 L 160 288 A 128 128 0 0 1 32 160 Z" fill="url(#quad-depression)" stroke="#d8b4fe" strokeWidth={advice.cyclePhase === 'DEPRESSION' ? 2.5 : 1} opacity={advice.cyclePhase === 'DEPRESSION' ? 1 : 0.8} />

                  <line x1="160" y1="32" x2="160" y2="288" stroke="#cbd5e1" strokeWidth="1.2" opacity="0.6" />
                  <line x1="32" y1="160" x2="288" y2="160" stroke="#cbd5e1" strokeWidth="1.2" opacity="0.6" />

                  <text x="104" y="112" textAnchor="middle" fill="#ffffff" fontSize="19" fontWeight="700" style={{ textShadow: '0 2px 6px rgba(0,0,0,0.85)' }}>復甦期</text>
                  <text x="216" y="112" textAnchor="middle" fill="#ffffff" fontSize="19" fontWeight="700" style={{ textShadow: '0 2px 6px rgba(0,0,0,0.85)' }}>繁榮期</text>
                  <text x="104" y="218" textAnchor="middle" fill="#ffffff" fontSize="19" fontWeight="700" style={{ textShadow: '0 2px 6px rgba(0,0,0,0.85)' }}>蕭條期</text>
                  <text x="216" y="218" textAnchor="middle" fill="#ffffff" fontSize="19" fontWeight="700" style={{ textShadow: '0 2px 6px rgba(0,0,0,0.85)' }}>衰退期</text>

                  <g transform={`translate(160, 160) rotate(${angle})`} filter="url(#needle-glow)" className="transition-transform duration-700 ease-out">
                    <polygon points="-6,0 6,0 0,-112" fill="#fef3c7" stroke="#f59e0b" strokeWidth="1.2" />
                    <circle cx="0" cy="0" r="11" fill="#0f172a" stroke="#fde68a" strokeWidth="3" />
                    <circle cx="0" cy="0" r="4" fill="#fbbf24" />
                  </g>
                </svg>
              </div>

              <div className="mt-3 w-full flex justify-center">
                <div className={`px-3.5 py-1.5 rounded-full border text-xs sm:text-sm font-bold text-center max-w-full break-words ${pillColorMap[advice.positionTone] || pillColorMap.red}`}>
                  目前位置：{advice.positionLabel}
                </div>
              </div>
            </div>

            <div className="lg:col-span-6 flex flex-col justify-between gap-2 min-w-0">
              {advice.cards.map((card, idx) => (
                <div
                  key={idx}
                  className="bg-[#0d1a33]/90 hover:bg-[#112242] border border-slate-600/60 hover:border-cyan-400/50 rounded-xl px-3 py-2.5 sm:px-3.5 sm:py-2 flex items-center justify-between gap-2 sm:gap-3 transition-all shadow-sm min-w-0"
                >
                  <div className="flex items-center gap-2.5 sm:gap-3 min-w-0">
                    <SirenBeacon level={card.level} />
                    <div className="min-w-0">
                      <div className="text-[11px] sm:text-xs font-medium text-slate-300">{card.title}</div>
                      <div className="text-xs sm:text-base font-extrabold font-mono text-white tracking-tight break-words mt-0.5">
                        {card.mainText}
                        {card.accentText && (
                          <span className={`ml-1.5 ${card.accentColorClass || 'text-amber-300'}`}>
                            {card.accentText}
                          </span>
                        )}
                      </div>
                    </div>
                  </div>
                  <span className={`text-[10px] sm:text-xs font-semibold px-2 sm:px-2.5 py-1 rounded-md whitespace-nowrap shrink-0 self-center ${badgeStyleMap[card.level] || badgeStyleMap.green}`}>
                    {card.badge}
                  </span>
                </div>
              ))}
            </div>
          </div>

          <div className="bg-[#0d1a33]/95 border border-slate-500/60 rounded-xl px-3.5 sm:px-4 py-3 text-center shadow-[0_0_15px_rgba(56,189,248,0.12)]">
            <span className="text-xs sm:text-base font-bold text-slate-100 tracking-wide break-words">
              策略提示：<span className="text-cyan-200">{advice.strategyTip}</span>
            </span>
          </div>

          <div className={`rounded-xl px-3.5 sm:px-4 py-2.5 border flex flex-col gap-2 text-xs ${regime.isYieldRocPaused ? 'bg-rose-950/50 border-rose-500/60 text-rose-200' : regime.spreadRegime === 'BULL_STEEPENER' ? 'bg-emerald-950/35 border-emerald-500/50 text-emerald-100' : regime.spreadRegime === 'BEAR_STEEPENER' ? 'bg-amber-950/40 border-amber-500/50 text-amber-100' : 'bg-slate-900/70 border-slate-700/80 text-slate-300'}`}>
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
              <div className="flex flex-wrap items-center gap-2 font-semibold">
                <span className={`px-2 py-0.5 rounded text-[11px] font-bold ${regime.isYieldRocPaused ? 'bg-rose-500/30 text-rose-200 border border-rose-400/50 animate-pulse' : 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/40'}`}>
                  {regime.isYieldRocPaused ? '殖利率ROC暫緩加碼' : '殖利率ROC正常'}
                </span>
                <span>10Y美債 5日ROC：{regime.yieldRocStatusText}</span>
              </div>
              <div className="flex flex-wrap items-center gap-2 font-mono text-[11px]">
                <span className={`px-2 py-0.5 rounded border ${regime.spreadRegime === 'BEAR_STEEPENER' ? 'bg-amber-900/60 border-amber-400/50 text-amber-200' : regime.spreadRegime === 'BULL_STEEPENER' ? 'bg-emerald-900/60 border-emerald-400/50 text-emerald-200' : 'bg-slate-800 border-slate-600 text-slate-300'}`}>
                  {regime.spreadRegimeLabel}
                </span>
                <span className="text-slate-300">
                  利差5日變化: {regime.spreadDelta5dBps !== null ? `${regime.spreadDelta5dBps >= 0 ? '+' : ''}${regime.spreadDelta5dBps.toFixed(1)} bps` : '--'}
                </span>
              </div>
            </div>
            <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-[11px] border-t border-slate-700/50 pt-1.5 text-slate-300">
              <span>解鎖標準：ROC ≤ +10 bps 斜率走平</span>
              <span className={regime.jobFilterPass ? 'text-emerald-300' : 'text-amber-300'}>
                就業濾網：{regime.unrateVal !== null ? `${regime.unrateVal.toFixed(1)}%` : '--'} / 薩姆規則 {regime.sahmValue !== null ? regime.sahmValue.toFixed(2) : '--'} ({regime.isSahmTriggered ? '已觸發' : regime.jobFilterPass ? '通過' : '未過'})
              </span>
              <span className={regime.vixRetreatPass ? 'text-emerald-300' : 'text-slate-400'}>
                波動回落濾網：VIX距20日高點 {regime.vixRetreatPct !== null ? `${regime.vixRetreatPct.toFixed(1)}%` : '--'} ({regime.vixRetreatPass ? '已回落≥10%' : '未達標'})
              </span>
            </div>
          </div>

          <div className={`rounded-xl px-3.5 sm:px-4 py-2.5 border flex flex-col sm:flex-row items-center justify-between gap-2 text-xs sm:text-sm ${effectiveMultiplier > 1 ? 'bg-red-950/50 border-red-500/60 text-red-200 shadow-[0_0_14px_rgba(239,68,68,0.2)]' : 'bg-slate-900/70 border-slate-700/80 text-slate-300'}`}>
            <div className="flex flex-wrap items-center justify-center sm:justify-start gap-2 font-semibold text-center sm:text-left">
              <span className={`px-2 py-0.5 rounded text-[11px] font-bold ${volFilter.isHighVol ? 'bg-red-500/30 text-red-200 border border-red-400/50 animate-pulse' : effectiveMultiplier > 1 ? 'bg-amber-500/30 text-amber-200 border border-amber-400/50' : 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/40'}`}>
                {volFilter.isHighVol ? '高波動濾網已啟動 (1.5x)' : effectiveMultiplier > 1 ? `熊陡利差補償 (${effectiveMultiplier.toFixed(1)}x)` : '波動與利差正常 (1.0x)'}
              </span>
              <span>
                動態波動度濾網 (門檻 VIX 25)：目前 VIX {volFilter.vixVal !== null ? volFilter.vixVal.toFixed(2) : '--'}
              </span>
            </div>
            <div className="font-mono text-xs text-slate-200 text-center sm:text-right">
              金字塔加碼間距：
              <span className={effectiveMultiplier > 1 ? 'text-amber-300 font-bold ml-1' : 'text-cyan-300 font-bold ml-1'}>
                S1 -{effectiveTiers[0]}% / S2 -{effectiveTiers[1]}% / S3 -{effectiveTiers[2]}%
              </span>
              {effectiveMultiplier > 1 && <span className="text-red-300 ml-1.5">(綜合 {effectiveMultiplier.toFixed(1)}x 防過早打滿)</span>}
            </div>
          </div>

          <div className={`rounded-xl px-3.5 sm:px-4 py-2.5 border flex flex-col sm:flex-row items-center justify-between gap-2 text-xs sm:text-sm ${isHighRateEnv ? 'bg-amber-950/40 border-amber-500/60 text-amber-200 shadow-[0_0_14px_rgba(245,158,11,0.18)]' : 'bg-slate-900/70 border-slate-700/80 text-slate-300'}`}>
            <div className="flex flex-wrap items-center justify-center sm:justify-start gap-2 font-semibold text-center sm:text-left">
              <span className={`px-2 py-0.5 rounded text-[11px] font-bold ${isHighRateEnv ? 'bg-amber-500/30 text-amber-200 border border-amber-400/50 animate-pulse' : 'bg-cyan-500/20 text-cyan-300 border border-cyan-500/40'}`}>
                {isHighRateEnv ? '高利率風控啟動 (10Y > 4.5%)' : '利率風控常態'}
              </span>
              <span>
                10Y美債 {us10YVal !== null ? `${us10YVal.toFixed(2)}%` : '--'}｜衛星硬停損：<b className={isHighRateEnv ? 'text-rose-300' : 'text-slate-100'}>{isHighRateEnv ? '-12%' : '-15%'}</b>
              </span>
            </div>
            <div className="text-[11px] sm:text-xs text-slate-200 text-center sm:text-right">
              {isHighRateEnv ? (
                <span className="text-amber-300 font-semibold">跌破 MA60 標的全面凍結加碼1/2</span>
              ) : (
                <span className="text-slate-400">主題衛星：+20%鎖利(max(8%,2×ATR%)減25%)｜全標的+35%(-12%減半/-18%出清)</span>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

// V58.6：戰術微調雙遲滯狀態機（VIX > 25 觸發 / < 20 連 3 日解除；熊陡 >= 4.5% 或 ROC 暫緩觸發 / ROC 正常且 (< 4.3% 或牛陡) 解除）
const evaluateMacroTiltHysteresis = (macroData, regime, prevVixTiltActive = false, prevBearSteepTiltActive = false) => {
  const vixVal = macroData?.vix?.value != null ? Number(macroData.vix.value) : null;
  const vixBelow20Streak = macroData?.vix?.below20Streak != null ? Number(macroData.vix.below20Streak) : 0;

  let vixTiltActive = Boolean(prevVixTiltActive);
  let vixTiltReason = '';
  if (vixVal !== null) {
    if (vixVal > 25) {
      vixTiltActive = true;
      vixTiltReason = `VIX(${vixVal.toFixed(1)})>25高波動`;
    } else if (prevVixTiltActive) {
      if (vixVal < 20 && vixBelow20Streak >= 3) {
        vixTiltActive = false;
      } else {
        vixTiltActive = true;
        vixTiltReason = vixVal < 20
          ? `VIX緩衝確認中(<20連${vixBelow20Streak}/3日)`
          : `VIX(${vixVal.toFixed(1)})高波動緩衝(待<20連3日解鎖)`;
      }
    }
  } else if (vixTiltActive) {
    vixTiltReason = 'VIX高波動鎖定中';
  }

  let bearSteepTiltActive = Boolean(prevBearSteepTiltActive);
  let bearSteepTiltReason = '';
  const triggerBearSteep = Boolean(
    regime?.isYieldRocPaused || (regime?.spreadRegime === 'BEAR_STEEPENER' && regime?.y10Val !== null && regime.y10Val >= 4.5)
  );
  const releaseBearSteep = Boolean(
    !regime?.isYieldRocPaused && ((regime?.y10Val !== null && regime.y10Val < 4.3) || regime?.spreadRegime === 'BULL_STEEPENER')
  );

  if (triggerBearSteep) {
    bearSteepTiltActive = true;
    bearSteepTiltReason = regime?.isYieldRocPaused ? '10Y ROC急升鎖定' : `高利率熊陡(10Y=${regime.y10Val.toFixed(2)}%)`;
  } else if (prevBearSteepTiltActive) {
    if (releaseBearSteep) {
      bearSteepTiltActive = false;
    } else {
      bearSteepTiltActive = true;
      bearSteepTiltReason = `高利率緩衝(10Y=${regime?.y10Val != null ? regime.y10Val.toFixed(2) + '%' : '--'}，待<4.3%或牛陡解鎖)`;
    }
  }

  return {
    vixVal,
    vixBelow20Streak,
    vixTiltActive,
    vixTiltReason,
    bearSteepTiltActive,
    bearSteepTiltReason
  };
};

// V58.6：依總經景氣定位與雙遲滯總經濾網計算 4 大資產目標比例與實際籌碼差異
const evaluateMacroTargetAllocation = ({
  macroData,
  advice,
  yieldRocPaused = false,
  vixTiltActive: prevVixTiltActive = false,
  bearSteepTiltActive: prevBearSteepTiltActive = false,
  holdings = [],
  investmentSettings = {}
}) => {
  const regime = evaluateMacroRegimeFilters(macroData, yieldRocPaused);
  const tiltState = evaluateMacroTiltHysteresis(macroData, regime, prevVixTiltActive, prevBearSteepTiltActive);
  const phase = advice?.cyclePhase || 'EXPANSION';
  const tone = advice?.positionTone || 'yellow';
  const isDefensivePhase = phase === 'RECESSION' || phase === 'DEPRESSION' || (phase === 'EXPANSION' && tone === 'red');

  let base = { MARKET_CORE: 40, THEME_SATELLITE: 15, BOND_CORE: 25, CASH_DEPOSIT: 20 };
  let baseReason = '溫和擴張（股債均衡）';

  if (phase === 'RECOVERY') {
    base = { MARKET_CORE: 50, THEME_SATELLITE: 25, BOND_CORE: 15, CASH_DEPOSIT: 10 };
    baseReason = '寬鬆復甦（積極偏多、拉高核心與衛星持股）';
  } else if (phase === 'DEPRESSION') {
    base = { MARKET_CORE: 40, THEME_SATELLITE: 10, BOND_CORE: 30, CASH_DEPOSIT: 20 };
    baseReason = '景氣築底（深蹲承接核心＋鎖定長債高息，搭配右側確認分批消化現金）';
  } else if (phase === 'RECESSION') {
    base = { MARKET_CORE: 25, THEME_SATELLITE: 5, BOND_CORE: 40, CASH_DEPOSIT: 30 };
    baseReason = '衰退警戒（高度防禦、核心停買不殺低並重倉債券與現金）';
  } else if (tone === 'red') {
    base = { MARKET_CORE: 35, THEME_SATELLITE: 10, BOND_CORE: 25, CASH_DEPOSIT: 30 };
    baseReason = '高通膨／高利率修正警戒（收斂衛星、拉高現金／高利定存防禦）';
  } else if (tone === 'green') {
    base = { MARKET_CORE: 45, THEME_SATELLITE: 20, BOND_CORE: 20, CASH_DEPOSIT: 15 };
    baseReason = '穩健擴張順風區（偏多持有、適度留現金）';
  }

  const targets = { ...base };
  const tilts = [];
  const infoNotes = [];

  // 戰術微調 1（含遲滯緩衝）：VIX > 25 觸發、須 < 20 連續 3 交易日才解除
  if (tiltState.vixTiltActive) {
    const delta = Math.min(5, Math.max(0, targets.THEME_SATELLITE - 5));
    if (delta > 0) {
      targets.THEME_SATELLITE -= delta;
      targets.CASH_DEPOSIT += delta;
      tilts.push(`${tiltState.vixTiltReason}：衛星 -${delta}% → 現金/高利定存 +${delta}%`);
    }
  }

  // 戰術微調 2（含遲滯緩衝 ＋ 牛陡 10Y >= 4.0% 地板）
  if (tiltState.bearSteepTiltActive) {
    const delta = Math.min(5, Math.max(0, targets.BOND_CORE - 10));
    if (delta > 0) {
      targets.BOND_CORE -= delta;
      targets.CASH_DEPOSIT += delta;
      tilts.push(`${tiltState.bearSteepTiltReason}：債券 -${delta}% → 現金/高利定存 +${delta}%`);
    }
  } else if (regime.spreadRegime === 'BULL_STEEPENER' && !regime.isYieldRocPaused) {
    if (regime.y10Val !== null && regime.y10Val >= 4.0) {
      const delta = Math.min(5, Math.max(0, targets.CASH_DEPOSIT - 10));
      if (delta > 0) {
        targets.CASH_DEPOSIT -= delta;
        targets.BOND_CORE += delta;
        tilts.push(`降息牛陡且10Y(${regime.y10Val.toFixed(2)}%)≥4.0%：現金 -${delta}% → 債券核心 +${delta}%`);
      }
    } else if (regime.y10Val !== null && regime.y10Val < 4.0) {
      infoNotes.push(`牛陡但 10Y(${regime.y10Val.toFixed(2)}%)<4.0%：債息空間收斂，不追高加碼債券`);
    }
  }

  const actualValues = { MARKET_CORE: 0, THEME_SATELLITE: 0, BOND_CORE: 0, CASH_DEPOSIT: 0 };
  const itemCounts = { MARKET_CORE: 0, THEME_SATELLITE: 0, BOND_CORE: 0, CASH_DEPOSIT: 0 };

  holdings.forEach(item => {
    const mv = Number(item.marketValue) || 0;
    if (item.isCashDeposit || isCashOrDeposit(item['類別'], item['標的'])) {
      actualValues.CASH_DEPOSIT += mv;
      itemCounts.CASH_DEPOSIT += 1;
    } else {
      const pId = resolveStrategyProfile(item['標的'], item['名稱'], item['類別'], investmentSettings[item['標的']]);
      if (actualValues[pId] !== undefined) {
        actualValues[pId] += mv;
        itemCounts[pId] += 1;
      } else {
        actualValues.MARKET_CORE += mv;
        itemCounts.MARKET_CORE += 1;
      }
    }
  });

  const totalValue = Object.values(actualValues).reduce((a, b) => a + b, 0);

  const metaList = [
    { id: 'MARKET_CORE', label: '核心股票', sub: '市值型核心', colorHex: '#3B82F6', textClass: 'text-blue-300', barClass: 'bg-blue-500', borderClass: 'border-blue-500/40' },
    { id: 'THEME_SATELLITE', label: '衛星股票', sub: '主題型衛星', colorHex: '#F97316', textClass: 'text-orange-300', barClass: 'bg-orange-500', borderClass: 'border-orange-500/40' },
    { id: 'BOND_CORE', label: '債券核心', sub: '債券型核心', colorHex: '#A855F7', textClass: 'text-purple-300', barClass: 'bg-purple-500', borderClass: 'border-purple-500/40' },
    { id: 'CASH_DEPOSIT', label: '現金/高利率定存', sub: '防禦與低接彈藥', colorHex: '#10B981', textClass: 'text-emerald-300', barClass: 'bg-emerald-500', borderClass: 'border-emerald-500/40' }
  ];

  const buckets = metaList.map(m => {
    const targetPct = targets[m.id];
    const actualValue = actualValues[m.id];
    const actualPct = totalValue > 0 ? (actualValue / totalValue) * 100 : 0;
    const targetValue = (totalValue * targetPct) / 100;
    const diffPct = actualPct - targetPct;
    const adjustAmount = targetValue - actualValue; // > 0 需增持, < 0 需減碼
    let status = 'BALANCED';
    if (diffPct >= 3) status = 'OVERWEIGHT';
    else if (diffPct <= -3) status = 'UNDERWEIGHT';
    // V58.6：防禦期核心股票超配時採「停買稀釋、不主動殺低賣出」
    const isCorePassiveDilution = m.id === 'MARKET_CORE' && isDefensivePhase && status === 'OVERWEIGHT';
    return {
      ...m,
      count: itemCounts[m.id],
      targetPct,
      actualPct,
      actualValue,
      targetValue,
      diffPct,
      adjustAmount,
      status,
      isCorePassiveDilution
    };
  });

  return { baseReason, tilts, infoNotes, isDefensivePhase, tiltState, totalValue, buckets };
};

// V58.6：首頁總經動態目標配置 vs. 目前籌碼差異面板（支援核心防禦期停買稀釋與雙遲滯提示）
const TargetAllocationPanel = ({ allocationPlan, advice }) => {
  if (!allocationPlan) return null;
  const { baseReason, tilts, infoNotes = [], totalValue, buckets } = allocationPlan;

  return (
    <div className="bg-gradient-to-br from-slate-800/95 via-slate-850 to-slate-900 p-4 sm:p-6 rounded-2xl border border-slate-700/80 shadow-xl space-y-4">
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-2 border-b border-slate-700/70 pb-3">
        <div>
          <h3 className="text-base sm:text-xl font-bold text-white flex items-center gap-2">
            <Target className="w-5 h-5 text-emerald-400" />
            總經動態目標配置 vs. 目前籌碼差異
          </h3>
          <p className="text-xs text-slate-400 mt-1">
            基準依據：<span className="text-cyan-300 font-semibold">{advice?.positionLabel}</span> — {baseReason}
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-1.5">
          {tilts.length > 0 ? tilts.map((t, i) => (
            <span key={`tilt-${i}`} className="text-[11px] px-2.5 py-1 rounded-full bg-amber-950/70 border border-amber-500/40 text-amber-200 font-medium">
              ⚡ {t}
            </span>
          )) : infoNotes.length === 0 && (
            <span className="text-[11px] px-2.5 py-1 rounded-full bg-slate-900 border border-slate-600 text-slate-300">
              依景氣循環標準權重（±3% 內視為均衡）
            </span>
          )}
          {infoNotes.map((n, i) => (
            <span key={`note-${i}`} className="text-[11px] px-2.5 py-1 rounded-full bg-cyan-950/70 border border-cyan-500/40 text-cyan-200 font-medium">
              ℹ️ {n}
            </span>
          ))}
        </div>
      </div>

      {/* 100% 堆疊比例對照條 */}
      <div className="space-y-2 bg-slate-900/60 p-3.5 rounded-xl border border-slate-700/70">
        <div>
          <div className="flex justify-between text-[11px] text-slate-300 mb-1">
            <span className="font-semibold">🎯 總經建議目標配置 (100%)</span>
            <span className="font-mono text-slate-400">
              {buckets.map(b => `${b.label} ${b.targetPct}%`).join(' ｜ ')}
            </span>
          </div>
          <div className="w-full h-3.5 rounded-full overflow-hidden flex bg-slate-800 border border-slate-700">
            {buckets.map(b => (
              <div
                key={`t-${b.id}`}
                style={{ width: `${b.targetPct}%`, backgroundColor: b.colorHex }}
                title={`${b.label} 目標 ${b.targetPct}%`}
                className="h-full transition-all duration-500 first:rounded-l-full last:rounded-r-full"
              />
            ))}
          </div>
        </div>
        <div>
          <div className="flex justify-between text-[11px] text-slate-300 mb-1">
            <span className="font-semibold">💼 目前實際籌碼分佈 (總資產 {formatCurrency(totalValue)})</span>
            <span className="font-mono text-slate-400">
              {buckets.map(b => `${b.label} ${b.actualPct.toFixed(1)}%`).join(' ｜ ')}
            </span>
          </div>
          <div className="w-full h-3.5 rounded-full overflow-hidden flex bg-slate-800 border border-slate-700">
            {totalValue > 0 ? buckets.map(b => (
              <div
                key={`a-${b.id}`}
                style={{ width: `${Math.max(0, b.actualPct)}%`, backgroundColor: b.colorHex }}
                title={`${b.label} 目前 ${b.actualPct.toFixed(1)}% (${formatCurrency(b.actualValue)})`}
                className="h-full transition-all duration-500 opacity-90"
              />
            )) : <div className="w-full h-full bg-slate-700/50" />}
          </div>
        </div>
      </div>

      {/* 四大資產類別差異明細卡片 */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5">
        {buckets.map(b => {
          const isOver = b.status === 'OVERWEIGHT';
          const isUnder = b.status === 'UNDERWEIGHT';
          const isPassiveDilute = b.isCorePassiveDilution;
          const badgeClass = isPassiveDilute
            ? 'bg-amber-950/80 text-amber-200 border-amber-500/50'
            : isOver
              ? 'bg-rose-950/80 text-rose-300 border-rose-500/50'
              : isUnder
                ? 'bg-amber-950/80 text-amber-300 border-amber-500/50'
                : 'bg-emerald-950/80 text-emerald-300 border-emerald-500/50';
          const badgeText = isPassiveDilute
            ? '超配・停買稀釋'
            : isOver
              ? '超配・可調節'
              : isUnder
                ? '低配・待補齊'
                : '配置均衡';
          return (
            <div key={b.id} className={`bg-slate-900/75 rounded-xl p-3.5 border ${b.borderClass} flex flex-col justify-between gap-2.5`}>
              <div className="flex items-start justify-between gap-2">
                <div>
                  <div className={`text-sm font-bold ${b.textClass}`}>{b.label}</div>
                  <div className="text-[10px] text-slate-400 mt-0.5">{b.sub}（目前 {b.count} 筆）</div>
                </div>
                <span className={`text-[10px] px-2 py-0.5 rounded border font-semibold whitespace-nowrap ${badgeClass}`}>
                  {badgeText}
                </span>
              </div>

              <div className="space-y-1.5">
                <div className="flex items-baseline justify-between font-mono">
                  <div>
                    <span className="text-xl font-extrabold text-white">{b.actualPct.toFixed(1)}%</span>
                    <span className="text-[11px] text-slate-400 ml-1">/ 目標 {b.targetPct}%</span>
                  </div>
                  <span className={`text-xs font-bold ${isPassiveDilute ? 'text-amber-300' : isOver ? 'text-rose-400' : isUnder ? 'text-amber-300' : 'text-emerald-400'}`}>
                    {b.diffPct >= 0 ? '+' : ''}{b.diffPct.toFixed(1)}%
                  </span>
                </div>

                {/* 單項進度條含目標標記線 */}
                <div className="relative h-2 w-full bg-slate-800 rounded-full overflow-visible">
                  <div
                    className={`h-full rounded-full transition-all duration-500 ${b.barClass}`}
                    style={{ width: `${Math.min(100, Math.max(0, b.actualPct))}%` }}
                  />
                  <div
                    className="absolute -top-0.5 -bottom-0.5 w-0.5 bg-white shadow-[0_0_6px_#ffffff]"
                    style={{ left: `${Math.min(100, b.targetPct)}%` }}
                    title={`目標比例 ${b.targetPct}%`}
                  />
                </div>
              </div>

              <div className="border-t border-slate-700/60 pt-2 space-y-1 text-[11px]">
                <div className="flex justify-between">
                  <span className="text-slate-400">目前市值</span>
                  <span className="font-mono text-slate-200">{formatCurrency(b.actualValue)}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-400">目標市值</span>
                  <span className="font-mono text-slate-300">{formatCurrency(b.targetValue)}</span>
                </div>
                <div className="flex justify-between items-center pt-1 border-t border-slate-800 gap-2">
                  <span className="text-slate-400 shrink-0">籌碼調整建議</span>
                  <span className={`font-mono font-bold text-right ${isPassiveDilute ? 'text-amber-300' : isOver ? 'text-rose-300' : isUnder ? 'text-cyan-300' : 'text-emerald-300'}`}>
                    {isPassiveDilute
                      ? '暫緩買進（不殺低）'
                      : b.status === 'BALANCED'
                        ? '維持現狀'
                        : b.adjustAmount > 0
                          ? `增持 +${formatCurrency(b.adjustAmount)}`
                          : `減碼 -${formatCurrency(Math.abs(b.adjustAmount))}`}
                  </span>
                </div>
                {isPassiveDilute && (
                  <div className="text-[10px] text-amber-200/85 bg-amber-950/30 border border-amber-500/25 rounded px-2 py-1 mt-1 leading-snug">
                    🛡️ 防禦期不賣核心底倉，後續新資金／配息優先補齊債券或現金自然稀釋。
                  </div>
                )}
              </div>
            </div>
          );
        })}
      </div>

      {buckets.find(b => b.id === 'CASH_DEPOSIT')?.actualValue === 0 && (
        <div className="text-[11px] text-emerald-200/90 bg-emerald-950/35 border border-emerald-500/30 rounded-lg px-3 py-2">
          💡 提示：目前帳本尚未登錄「現金/高利率定存」部位。您可在 Google 試算表「my_investments」新增一列，將類別填為 <b>現金/高利率定存</b>、標的填如 <b>TWD-CASH</b>（或外幣 <b>USD-TD</b>）、金額填存款本金，即會自動加總進總資產並即時計算防禦水位差異。
        </div>
      )}
    </div>
  );
};

// V58.8：雙視角 4 張 KPI 摘要卡片（總資產含現金；投入成本／損益／主 ROI 僅計股債投資部位）
const KpiSummaryCards = ({ summary, className = '' }) => {
  const kpiItems = [
    {
      label: '總資產現值',
      value: formatCurrency(summary.totalValue),
      sub: `投資 ${formatCurrency(summary.investedValue)} ｜ 現金 ${formatCurrency(summary.cashValue)} (${summary.cashWeightPct.toFixed(1)}%)`,
      icon: DollarSign,
      color: 'text-yellow-400',
      bg: 'bg-blue-900/50',
      iColor: 'text-blue-400'
    },
    {
      label: '投入成本 (不含現金)',
      value: formatCurrency(summary.investedCost),
      sub: `含現金總本金 ${formatCurrency(summary.totalCostWithCash)}`,
      icon: Briefcase,
      color: 'text-white',
      bg: 'bg-purple-900/50',
      iColor: 'text-purple-400'
    },
    {
      label: '未實現淨損益 (已扣稅費)',
      value: `${summary.investedPL > 0 ? '+' : ''}${formatCurrency(summary.investedPL)}`,
      sub: summary.hasForeignCash
        ? `外幣匯兌 ${summary.cashFxPL >= 0 ? '+' : ''}${formatCurrency(summary.cashFxPL)} ｜ 已實現 ${summary.totalRealizedPL >= 0 ? '+' : ''}${formatCurrency(summary.totalRealizedPL)}`
        : `累計已實現 ${summary.totalRealizedPL >= 0 ? '+' : ''}${formatCurrency(summary.totalRealizedPL)}`,
      icon: summary.investedPL >= 0 ? ArrowUpCircle : ArrowDownCircle,
      color: summary.investedPL >= 0 ? 'text-red-500' : 'text-green-500',
      bg: summary.investedPL >= 0 ? 'bg-red-900/30' : 'bg-green-900/30',
      iColor: summary.investedPL >= 0 ? 'text-red-500' : 'text-green-500'
    },
    {
      label: '投資報酬率 (ROI)',
      value: `${summary.investedROI > 0 ? '+' : ''}${formatPercent(summary.investedROI)}`,
      sub: `含現金總報酬 ${summary.totalROIWithCash > 0 ? '+' : ''}${formatPercent(summary.totalROIWithCash)}`,
      icon: PieIcon,
      color: summary.investedROI >= 0 ? 'text-red-500' : 'text-green-500',
      bg: 'bg-slate-700',
      iColor: 'text-slate-300'
    }
  ];

  return (
    <div className={`grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4 ${className}`}>
      {kpiItems.map((item, idx) => (
        <div key={idx} className="bg-slate-800 p-4 sm:p-5 rounded-xl border border-slate-700 shadow flex items-center">
          <div className={`flex-shrink-0 ${item.bg} rounded-md p-3`}>
            <item.icon className={`h-6 w-6 ${item.iColor}`} />
          </div>
          <div className="ml-4 flex-1 min-w-0">
            <p className="text-xs sm:text-sm font-medium text-slate-400 truncate">{String(item.label)}</p>
            <p className={`${getResponsiveFontSize(item.value)} font-bold ${item.color} whitespace-nowrap overflow-hidden text-ellipsis`}>
              {String(item.value)}
            </p>
            {item.sub && (
              <p className="text-[10px] sm:text-[11px] text-slate-400/90 mt-1 leading-tight truncate" title={String(item.sub)}>
                {String(item.sub)}
              </p>
            )}
          </div>
        </div>
      ))}
    </div>
  );
};

// V58.8：買賣／定存交易記帳彈窗（支援 目前持股 / 觀察名單 / 自行輸入，寫回 Google 表單「my_investments」）
const TRADE_STRATEGY_OPTIONS = {
  '買入': ['基礎買入', '金字塔_S1', '金字塔_S2', '金字塔_S3', 'K值超賣', 'MA60有撐', 'MA120有撐', 'MA240有撐', '右側確認', '定存'],
  '減碼': ['逢高減碼', '鎖利1', '鎖利2', '轉投股市'],
  '出清': ['鎖利3', 'ATR停損', '硬停損', '獲利出清']
};

const TradeRecordModal = ({
  isOpen, onClose, onSubmit, isSubmitting,
  holdings = [], clearedHoldings = [], watchlist = [],
  realTimePrices = {}, usdRate = 1, feeDiscount = 1,
  gasWebAppUrl = '', prefill = null, onGoConfig
}) => {
  const [sourceMode, setSourceMode] = useState('HOLDING');
  const [symbol, setSymbol] = useState('');
  const [name, setName] = useState('');
  const [category, setCategory] = useState('股票');
  const [profile, setProfile] = useState('MARKET_CORE');
  const [date, setDate] = useState(getTodayTaipeiDateStr());
  const [direction, setDirection] = useState('買入');
  const [price, setPrice] = useState('');
  const [shares, setShares] = useState('');
  const [fxRate, setFxRate] = useState('32');
  const [amount, setAmount] = useState('');
  const [amountManual, setAmountManual] = useState(false);
  const [applyFeeTax, setApplyFeeTax] = useState(false);
  const [strategyOption, setStrategyOption] = useState('基礎買入');
  const [customStrategy, setCustomStrategy] = useState('');
  const [autoAnalyze, setAutoAnalyze] = useState(true);
  const [formError, setFormError] = useState('');
  const [note, setNote] = useState('');

  const allHoldingMap = useMemo(() => {
    const map = {};
    holdings.forEach(h => { map[String(h['標的']).toUpperCase()] = h; });
    return map;
  }, [holdings]);

  const computeAutoFx = useCallback((sym, cat) => {
    const isCash = isCashOrDeposit(cat, sym);
    const cashCurr = isCash ? getCashCurrencyCode(sym) : null;
    if (isCash && cashCurr && cashCurr !== 'TWD') {
      const fxTicker = cashCurr === 'USD' ? 'TWD=X' : `${cashCurr}TWD=X`;
      return Number(realTimePrices[fxTicker] || (cashCurr === 'USD' ? (usdRate > 1 ? usdRate : 32) : 1));
    }
    if (!isCash && isUsAsset(sym)) {
      return Number(realTimePrices['TWD=X'] || (usdRate > 1 ? usdRate : 32));
    }
    return 1;
  }, [realTimePrices, usdRate]);

  const applySymbolPreset = useCallback((symRaw, itemName, itemCat, preferredDir = null) => {
    const sym = String(symRaw || '').trim().toUpperCase();
    const cat = itemCat || (String(itemName || '').includes('債') ? '債券' : '股票');
    const isCash = isCashOrDeposit(cat, sym);
    const cashCurr = isCash ? getCashCurrencyCode(sym) : null;
    const isForeignCash = Boolean(isCash && cashCurr && cashCurr !== 'TWD');
    const liveFx = computeAutoFx(sym, cat);
    const nextDir = preferredDir || '買入';
    const nextPrice = isCash ? '1' : (realTimePrices[sym] != null ? String(realTimePrices[sym]) : '');

    setSymbol(sym);
    setName(itemName || sym);
    setCategory(cat);
    setProfile(getDefaultStrategyProfile(sym, itemName || sym, cat, 'CORE'));
    setFxRate(liveFx > 0 ? liveFx.toFixed(2) : '1');
    setPrice(nextPrice);
    setShares(isCash && !isForeignCash ? '' : (nextDir === '出清' && allHoldingMap[sym] ? String(allHoldingMap[sym].shares) : ''));
    setAmount('');
    setAmountManual(false);
    setDirection(nextDir);
    setStrategyOption(isCash ? '定存' : (TRADE_STRATEGY_OPTIONS[nextDir]?.[0] || '基礎買入'));
    setCustomStrategy('');
    setAutoAnalyze(!isCash);
    setFormError('');
  }, [computeAutoFx, realTimePrices, allHoldingMap]);

  useEffect(() => {
    if (!isOpen) return;
    setDate(getTodayTaipeiDateStr());
    setFormError('');
    setApplyFeeTax(false);
    setCustomStrategy('');
    setAmountManual(false);
	setNote(prefill?.note || '');

    if (prefill?.symbol) {
      const symUpper = String(prefill.symbol).trim().toUpperCase();
      const targetMode = prefill.sourceMode || (allHoldingMap[symUpper] ? 'HOLDING' : (watchlist.some(w => String(w['標的']).toUpperCase() === symUpper) ? 'WATCHLIST' : 'CUSTOM'));
      setSourceMode(targetMode);
      applySymbolPreset(symUpper, prefill.name || allHoldingMap[symUpper]?.['名稱'] || symUpper, prefill.category || allHoldingMap[symUpper]?.['類別'] || '股票', prefill.direction || '買入');
    } else if (holdings.length > 0) {
      setSourceMode('HOLDING');
      const first = holdings[0];
      applySymbolPreset(first['標的'], first['名稱'], first['類別'], '買入');
    } else if (watchlist.length > 0) {
      setSourceMode('WATCHLIST');
      const firstW = watchlist[0];
      applySymbolPreset(firstW['標的'], firstW['名稱'], firstW['類別'], '買入');
    } else {
      setSourceMode('CUSTOM');
      setSymbol('');
      setName('');
      setCategory('股票');
      setProfile('MARKET_CORE');
      setDirection('買入');
      setPrice('');
      setShares('');
      setFxRate('1');
      setAmount('');
      setStrategyOption('基礎買入');
      setAutoAnalyze(true);
    }
  }, [isOpen, prefill]);

  const symClean = String(symbol || '').trim().toUpperCase();
  const isCash = isCashOrDeposit(category, symClean);
  const cashCurr = isCash ? getCashCurrencyCode(symClean) : null;
  const isForeignCash = Boolean(isCash && cashCurr && cashCurr !== 'TWD');
  const isUS = !isCash && isUsAsset(symClean);
  const selectedHolding = symClean ? allHoldingMap[symClean] : null;
  const isBrandNewSymbol = Boolean(symClean && !selectedHolding && !clearedHoldings.some(c => String(c['標的']).toUpperCase() === symClean) && !watchlist.some(w => String(w['標的']).toUpperCase() === symClean));

  // 自動試算台幣金額 (使用者手動修改金額後即停止覆寫)
  useEffect(() => {
    if (!isOpen || amountManual) return;
    if (isCash && !isForeignCash) return;
    const pNum = Math.abs(parseFloat(price) || 0);
    const sNum = Math.abs(parseFloat(shares) || 0);
    const fxNum = (isUS || isForeignCash) ? Math.max(0.01, parseFloat(fxRate) || 1) : 1;
    if (pNum <= 0 || sNum <= 0) {
      setAmount('');
      return;
    }
    const grossTwd = (isCash && isForeignCash) ? (sNum * fxNum) : (pNum * sNum * fxNum);
    if (!isCash && !isUS && applyFeeTax) {
      const fee = Math.round(grossTwd * 0.001425 * feeDiscount);
      if (direction === '買入') {
        setAmount(String(Math.round(grossTwd + fee)));
      } else {
        const aType = detectAssetType(symClean, name, category);
        const taxRate = aType === 'ETF' ? 0.001 : (aType === 'BOND' ? 0 : 0.003);
        const tax = Math.round(grossTwd * taxRate);
        setAmount(String(Math.max(0, Math.round(grossTwd - fee - tax))));
      }
    } else {
      setAmount(String(Math.round(grossTwd)));
    }
  }, [isOpen, price, shares, fxRate, applyFeeTax, direction, isCash, isForeignCash, isUS, feeDiscount, symClean, name, category, amountManual]);

  if (!isOpen) return null;

  const handleDirectionChange = (nextDir) => {
    setDirection(nextDir);
    setFormError('');
    setAmountManual(false);
    if (isCash) {
      setStrategyOption(nextDir === '買入' ? '定存' : (nextDir === '減碼' ? '轉投股市' : '其他出清'));
    } else {
      setStrategyOption(TRADE_STRATEGY_OPTIONS[nextDir]?.[0] || '基礎買入');
    }
    if (nextDir === '出清' && selectedHolding) {
      if (isCash && !isForeignCash) {
        setAmount(String(Math.round(selectedHolding.costBasis || 0)));
        setShares(String(Math.round(selectedHolding.costBasis || 0)));
      } else {
        setShares(String(selectedHolding.shares));
      }
    }
  };

  const handleQuickSellRatio = (ratio) => {
    if (!selectedHolding) return;
    setAmountManual(false);
    if (isCash && !isForeignCash) {
      const base = Math.round(selectedHolding.costBasis || 0);
      const val = ratio >= 0.999 ? base : Math.max(1, Math.round(base * ratio));
      setAmount(String(val));
      setShares(String(val));
    } else {
      const qty = calcSellShares(selectedHolding.shares, ratio, isUS || isForeignCash);
      setShares(String(qty));
    }
    if (ratio >= 0.999 && direction !== '出清') {
      handleDirectionChange('出清');
      if (isCash && !isForeignCash) {
        const base = Math.round(selectedHolding.costBasis || 0);
        setAmount(String(base));
        setShares(String(base));
      } else {
        setShares(String(selectedHolding.shares));
      }
    }
  };

  const finalStrategy = strategyOption === '__CUSTOM__' ? String(customStrategy || '').trim() : strategyOption;
  const numPrice = isCash ? 1 : Math.abs(parseFloat(price) || 0);
  const numAmount = Math.abs(parseFloat(amount) || 0);
  const numShares = (isCash && !isForeignCash) ? numAmount : Math.abs(parseFloat(shares) || 0);
  const exceedWarning = Boolean(
    direction !== '買入' && selectedHolding && (
      (isCash && !isForeignCash && numAmount > selectedHolding.costBasis + 0.5) ||
      ((!isCash || isForeignCash) && numShares > selectedHolding.shares + SHARE_EPSILON)
    )
  );

  // 即時預覽買進後平均成本
  let buyPreviewText = '';
  if (direction === '買入' && selectedHolding && !isCash && numShares > 0 && numPrice > 0) {
    const newTotalShares = selectedHolding.shares + numShares;
    const oldBasis = isUS ? selectedHolding.costBasisRaw : selectedHolding.costBasis;
    const addedBasis = isUS ? (numPrice * numShares) : (numAmount > 0 ? numAmount : numPrice * numShares);
    const newAvg = newTotalShares > 0 ? (oldBasis + addedBasis) / newTotalShares : 0;
    buyPreviewText = `買進後：總持股 ${formatSharesText(newTotalShares, isUS)}、預估均價 ${isUS ? '$' : ''}${newAvg.toFixed(2)}`;
  }

  const handleFormSubmit = async (e) => {
    e.preventDefault();
    setFormError('');
    if (!gasWebAppUrl || !gasWebAppUrl.trim()) {
      setFormError('請先至「設定」頁面填入 Google Apps Script 網頁應用程式網址');
      return;
    }
    if (!date) {
      setFormError('請選擇交易日期');
      return;
    }
    if (!symClean) {
      setFormError('請選擇或輸入標的代號');
      return;
    }
    if (isCash) {
      if (isForeignCash && numShares <= 0) {
        setFormError('請輸入大於 0 的外幣金額');
        return;
      }
      if (numAmount <= 0) {
        setFormError('請輸入大於 0 的台幣交易本金金額');
        return;
      }
    } else {
      if (numPrice <= 0) {
        setFormError('請輸入大於 0 的成交單價');
        return;
      }
      if (numShares <= 0) {
        setFormError('請輸入大於 0 的成交股數');
        return;
      }
    }

    const res = await onSubmit({
      date,
      symbol: symClean,
      name: String(name || symClean).trim(),
      category,
      direction,
      price: numPrice,
      shares: numShares,
      amount: numAmount > 0 ? Math.round(numAmount) : Math.round(numPrice * numShares),
      strategy: finalStrategy || (isCash ? '定存' : (direction === '買入' ? '基礎買入' : direction)),
      autoAnalyze: !isCash && autoAnalyze,
      profile: (!isCash && isBrandNewSymbol) ? profile : '',
      note: String(note || '').replace(/\r?\n/g, ' ').trim()
    });
    if (res && !res.ok && res.message) {
      setFormError(res.message);
    }
  };

  return (
    <div className="fixed inset-0 z-[120] flex items-center justify-center bg-black/75 backdrop-blur-sm p-3 sm:p-4" onClick={() => !isSubmitting && onClose()}>
      <div
        className="w-full max-w-xl bg-slate-800 border border-slate-600 rounded-2xl shadow-2xl max-h-[92vh] overflow-y-auto custom-scrollbar"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="sticky top-0 z-10 flex items-center justify-between px-5 py-3.5 bg-slate-900/95 border-b border-slate-700 rounded-t-2xl">
          <div className="flex items-center gap-2">
            <PlusCircle className="w-5 h-5 text-emerald-400" />
            <h3 className="text-base sm:text-lg font-bold text-white">記錄買賣交易（寫回 Google 表單）</h3>
          </div>
          <button
            type="button"
            disabled={isSubmitting}
            onClick={onClose}
            className="text-slate-400 hover:text-white transition-colors disabled:opacity-40"
          >
            <XCircle className="w-5 h-5" />
          </button>
        </div>

        <form onSubmit={handleFormSubmit} className="p-4 sm:p-5 space-y-4">
          {(!gasWebAppUrl || !gasWebAppUrl.trim()) && (
            <div className="bg-amber-950/60 border border-amber-500/60 rounded-xl p-3 text-xs text-amber-200 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
              <span>⚠️ 尚未設定 Google Apps Script 網址，無法將交易寫回試算表。</span>
              <button
                type="button"
                onClick={() => { onClose(); if (onGoConfig) onGoConfig(); }}
                className="px-2.5 py-1 rounded bg-amber-600 hover:bg-amber-500 text-white font-semibold shrink-0 self-start sm:self-auto"
              >
                前往設定
              </button>
            </div>
          )}

          {/* 標的來源三選一 */}
          <div className="space-y-2">
            <label className="block text-xs font-semibold text-slate-300">1. 選擇標的來源</label>
            <div className="grid grid-cols-3 gap-2">
              {[
                { id: 'HOLDING', label: `目前持股 (${holdings.length})` },
                { id: 'WATCHLIST', label: `觀察名單 (${watchlist.length})` },
                { id: 'CUSTOM', label: '自行輸入' }
              ].map(tab => (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => {
                    setSourceMode(tab.id);
                    setFormError('');
                    if (tab.id === 'HOLDING' && holdings.length > 0) {
                      const f = holdings[0];
                      applySymbolPreset(f['標的'], f['名稱'], f['類別'], direction);
                    } else if (tab.id === 'WATCHLIST' && watchlist.length > 0) {
                      const w = watchlist[0];
                      applySymbolPreset(w['標的'], w['名稱'], w['類別'], '買入');
                    } else if (tab.id === 'CUSTOM') {
                      setAmountManual(false);
                      if (allHoldingMap[symClean] || watchlist.some(w => String(w['標的']).toUpperCase() === symClean)) {
                        setSymbol('');
                        setName('');
                        setPrice('');
                        setShares('');
                        setAmount('');
                      }
                    }
                  }}
                  className={`py-2 px-2 rounded-lg text-xs font-semibold border transition-colors ${sourceMode === tab.id ? 'bg-blue-600 border-blue-400 text-white shadow' : 'bg-slate-900/70 border-slate-700 text-slate-300 hover:bg-slate-700'}`}
                >
                  {tab.label}
                </button>
              ))}
            </div>

            {sourceMode === 'HOLDING' && (
              <div>
                <select
                  value={symClean}
                  onChange={(e) => {
                    const val = e.target.value;
                    const found = holdings.find(h => String(h['標的']).toUpperCase() === val)
                      || clearedHoldings.find(c => String(c['標的']).toUpperCase() === val);
                    if (found) applySymbolPreset(found['標的'], found['名稱'], found['類別'], found.hasPosition ? direction : '買入');
                  }}
                  className="w-full bg-slate-900 border border-slate-600 rounded-lg px-3 py-2 text-sm text-white focus:outline-none focus:border-blue-400"
                >
                  {holdings.length === 0 && clearedHoldings.length === 0 && <option value="">目前無持股紀錄，請改用觀察名單或自行輸入</option>}
                  {holdings.length > 0 && (
                    <optgroup label="持有中部位">
                      {holdings.map(h => (
                        <option key={h['標的']} value={String(h['標的']).toUpperCase()}>
                          {h['標的']} {h['名稱']}（{h.isCashDeposit ? `餘額 ${formatCurrency(h.marketValue)}` : `持 ${formatSharesText(h.shares, h.isUS)}`}）
                        </option>
                      ))}
                    </optgroup>
                  )}
                  {clearedHoldings.length > 0 && (
                    <optgroup label="已出清歷史標的（重新買回）">
                      {clearedHoldings.map(c => (
                        <option key={`clr-${c['標的']}`} value={String(c['標的']).toUpperCase()}>
                          {c['標的']} {c['名稱']}（空手）
                        </option>
                      ))}
                    </optgroup>
                  )}
                </select>
                {selectedHolding && (
                  <div className="mt-1.5 text-[11px] text-slate-400 flex flex-wrap gap-x-3 gap-y-0.5 font-mono">
                    {selectedHolding.isCashDeposit ? (
                      <span>目前帳面餘額：<b className="text-emerald-300">{formatCurrency(selectedHolding.marketValue)}</b></span>
                    ) : (
                      <>
                        <span>剩餘持股：<b className="text-white">{formatSharesText(selectedHolding.shares, selectedHolding.isUS)}</b></span>
                        <span>均價：<b className="text-slate-200">{selectedHolding.isUS ? '$' : ''}{formatPrice(selectedHolding.buyPriceRaw || selectedHolding.buyPrice)}</b></span>
                        <span>現價：<b className="text-yellow-400">{selectedHolding.isUS ? '$' : ''}{formatPrice(selectedHolding.currentPriceRaw || selectedHolding.currentPrice)}</b></span>
                      </>
                    )}
                  </div>
                )}
              </div>
            )}

            {sourceMode === 'WATCHLIST' && (
              <select
                value={symClean}
                onChange={(e) => {
                  const val = e.target.value;
                  const found = watchlist.find(w => String(w['標的']).toUpperCase() === val);
                  if (found) applySymbolPreset(found['標的'], found['名稱'], found['類別'], '買入');
                }}
                className="w-full bg-slate-900 border border-slate-600 rounded-lg px-3 py-2 text-sm text-white focus:outline-none focus:border-cyan-400"
              >
                {watchlist.length === 0 && <option value="">觀察名單為空，請切換至自行輸入</option>}
                {watchlist.map(w => (
                  <option key={w['標的']} value={String(w['標的']).toUpperCase()}>
                    {w['標的']} {w['名稱']}{w.isAlreadyHeld ? '（已持有）' : ''}{w.isRealData ? ` ｜ 現價 ${w.isUS ? '$' : ''}${formatPrice(w.currentPriceRaw)}` : ''}
                  </option>
                ))}
              </select>
            )}

            {sourceMode === 'CUSTOM' && (
              <div className="grid grid-cols-1 sm:grid-cols-12 gap-2.5">
                <div className="sm:col-span-4">
                  <label className="block text-[11px] text-slate-400 mb-1">標的代號 (必填)</label>
                  <input
                    type="text"
                    value={symbol}
                    onChange={(e) => {
                      const val = e.target.value.toUpperCase();
                      setSymbol(val);
                      setAmountManual(false);
                      const liveFx = computeAutoFx(val, category);
                      if (liveFx > 0) setFxRate(liveFx.toFixed(2));
                      if (isCashOrDeposit(category, val)) setPrice('1');
                    }}
                    placeholder="2330.TW / NVDA / TWD-CASH"
                    className="w-full bg-slate-900 border border-slate-600 rounded-lg px-2.5 py-2 text-xs text-white focus:outline-none focus:border-blue-400"
                  />
                </div>
                <div className="sm:col-span-4">
                  <label className="block text-[11px] text-slate-400 mb-1">標的名稱 (必填)</label>
                  <input
                    type="text"
                    value={name}
                    onChange={(e) => {
                      const val = e.target.value;
                      setName(val);
                      if (val.includes('債') && category === '股票') {
                        setCategory('債券');
                        setProfile('BOND_CORE');
                      }
                    }}
                    placeholder="如 台積電 / 台幣高利定存"
                    className="w-full bg-slate-900 border border-slate-600 rounded-lg px-2.5 py-2 text-xs text-white focus:outline-none focus:border-blue-400"
                  />
                </div>
                <div className="sm:col-span-4">
                  <label className="block text-[11px] text-slate-400 mb-1">類別</label>
                  <select
                    value={category}
                    onChange={(e) => {
                      const cat = e.target.value;
                      setCategory(cat);
                      setAmountManual(false);
                      if (isCashOrDeposit(cat, symClean)) {
                        setPrice('1');
                        setStrategyOption(direction === '買入' ? '定存' : '轉投股市');
                        setAutoAnalyze(false);
                      } else if (cat === '債券') {
                        setProfile('BOND_CORE');
                        setAutoAnalyze(true);
                      } else {
                        setProfile('MARKET_CORE');
                        setAutoAnalyze(true);
                      }
                    }}
                    className="w-full bg-slate-900 border border-slate-600 rounded-lg px-2.5 py-2 text-xs text-white focus:outline-none focus:border-blue-400"
                  >
                    <option value="股票">股票</option>
                    <option value="債券">債券</option>
                    <option value="現金/高利率定存">現金/高利率定存</option>
                  </select>
                </div>
              </div>
            )}
          </div>

          {/* 日期與方向 */}
          <div className="grid grid-cols-1 sm:grid-cols-12 gap-3 items-end">
            <div className="sm:col-span-5">
              <label className="block text-xs font-semibold text-slate-300 mb-1">2. 交易日期</label>
              <input
                type="date"
                value={date}
                onChange={(e) => setDate(e.target.value)}
                className="w-full bg-slate-900 border border-slate-600 rounded-lg px-3 py-2 text-sm text-white focus:outline-none focus:border-blue-400"
              />
            </div>
            <div className="sm:col-span-7">
              <label className="block text-xs font-semibold text-slate-300 mb-1">3. 交易方向</label>
              <div className="grid grid-cols-3 gap-2">
                {[
                  { id: '買入', label: isCash ? '存入 / 新增' : '買入', active: 'bg-emerald-600 border-emerald-400 text-white' },
                  { id: '減碼', label: isCash ? '提領 / 轉出' : '減碼', active: 'bg-amber-600 border-amber-400 text-white' },
                  { id: '出清', label: isCash ? '結清' : '全數出清', active: 'bg-rose-600 border-rose-400 text-white' }
                ].map(d => (
                  <button
                    key={d.id}
                    type="button"
                    onClick={() => handleDirectionChange(d.id)}
                    className={`py-2 rounded-lg text-xs font-bold border transition-colors ${direction === d.id ? d.active : 'bg-slate-900/70 border-slate-700 text-slate-300 hover:bg-slate-700'}`}
                  >
                    {d.label}
                  </button>
                ))}
              </div>
            </div>
          </div>

          {/* 價格、股數、匯率與金額 */}
          <div className="bg-slate-900/60 border border-slate-700 rounded-xl p-3.5 space-y-3">
            {direction !== '買入' && selectedHolding && (
              <div className="flex flex-wrap items-center gap-1.5 text-[11px]">
                <span className="text-slate-400 mr-1">快速帶入比例：</span>
                {(isCash ? [0.25, 0.5, 1] : [0.2, 0.25, 0.35, 0.5, 1]).map(r => (
                  <button
                    key={r}
                    type="button"
                    onClick={() => handleQuickSellRatio(r)}
                    className="px-2 py-0.5 rounded bg-slate-800 hover:bg-slate-700 border border-slate-600 text-slate-200 font-mono"
                  >
                    {r >= 1 ? '全部 100%' : `${Math.round(r * 100)}%`}
                  </button>
                ))}
              </div>
            )}

            {isCash && !isForeignCash ? (
              <div>
                <label className="block text-xs text-slate-300 mb-1">
                  台幣本金金額 (TWD)
                </label>
                <input
                  type="number"
                  min="1"
                  step="1"
                  value={amount}
                  onChange={(e) => {
                    setAmountManual(true);
                    setAmount(e.target.value);
                    setShares(e.target.value);
                  }}
                  placeholder="例如：300000"
                  className="w-full bg-slate-800 border border-emerald-500/50 rounded-lg px-3 py-2 text-sm font-mono text-white focus:outline-none focus:border-emerald-400"
                />
                <p className="text-[10px] text-slate-400 mt-1">台幣現金／高利率定存自動以單價 1、股數 = 本金寫入。</p>
              </div>
            ) : isCash && isForeignCash ? (
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                <div>
                  <label className="block text-[11px] text-slate-300 mb-1">外幣金額 ({cashCurr})</label>
                  <input
                    type="number"
                    min="0"
                    step="0.01"
                    value={shares}
                    onChange={(e) => { setAmountManual(false); setShares(e.target.value); }}
                    placeholder="如 10000"
                    className="w-full bg-slate-800 border border-slate-600 rounded-lg px-2.5 py-2 text-sm font-mono text-white focus:outline-none focus:border-emerald-400"
                  />
                </div>
                <div>
                  <label className="block text-[11px] text-slate-300 mb-1">換匯匯率 ({cashCurr}/TWD)</label>
                  <input
                    type="number"
                    min="0"
                    step="0.01"
                    value={fxRate}
                    onChange={(e) => { setAmountManual(false); setFxRate(e.target.value); }}
                    className="w-full bg-slate-800 border border-slate-600 rounded-lg px-2.5 py-2 text-sm font-mono text-white focus:outline-none focus:border-emerald-400"
                  />
                </div>
                <div>
                  <div className="flex justify-between items-center mb-1">
                    <label className="text-[11px] text-slate-300">台幣成本 (TWD)</label>
                    {amountManual && (
                      <button type="button" onClick={() => setAmountManual(false)} className="text-[10px] text-cyan-300 hover:underline">重算</button>
                    )}
                  </div>
                  <input
                    type="number"
                    min="0"
                    step="1"
                    value={amount}
                    onChange={(e) => { setAmountManual(true); setAmount(e.target.value); }}
                    className="w-full bg-slate-800 border border-emerald-500/50 rounded-lg px-2.5 py-2 text-sm font-mono text-white focus:outline-none focus:border-emerald-400"
                  />
                </div>
              </div>
            ) : (
              <div className="space-y-2.5">
                <div className={`grid grid-cols-1 ${isUS ? 'sm:grid-cols-4' : 'sm:grid-cols-3'} gap-2.5`}>
                  <div>
                    <label className="block text-[11px] text-slate-300 mb-1">成交單價 ({isUS ? 'USD' : 'TWD'})</label>
                    <input
                      type="number"
                      min="0"
                      step="0.0001"
                      value={price}
                      onChange={(e) => { setAmountManual(false); setPrice(e.target.value); }}
                      placeholder="成交價"
                      className="w-full bg-slate-800 border border-slate-600 rounded-lg px-2.5 py-2 text-sm font-mono text-white focus:outline-none focus:border-blue-400"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] text-slate-300 mb-1">成交股數</label>
                    <input
                      type="number"
                      min="0"
                      step={isUS ? '0.0001' : '1'}
                      value={shares}
                      onChange={(e) => { setAmountManual(false); setShares(e.target.value); }}
                      placeholder={isUS ? '如 10.5' : '如 1000'}
                      className="w-full bg-slate-800 border border-slate-600 rounded-lg px-2.5 py-2 text-sm font-mono text-white focus:outline-none focus:border-blue-400"
                    />
                  </div>
                  {isUS && (
                    <div>
                      <label className="block text-[11px] text-slate-300 mb-1">匯率 (USD/TWD)</label>
                      <input
                        type="number"
                        min="0"
                        step="0.01"
                        value={fxRate}
                        onChange={(e) => { setAmountManual(false); setFxRate(e.target.value); }}
                        className="w-full bg-slate-800 border border-slate-600 rounded-lg px-2.5 py-2 text-sm font-mono text-white focus:outline-none focus:border-blue-400"
                      />
                    </div>
                  )}
                  <div>
                    <div className="flex justify-between items-center mb-1">
                      <label className="text-[11px] text-yellow-300 font-semibold">台幣金額 (TWD)</label>
                      {amountManual && (
                        <button type="button" onClick={() => setAmountManual(false)} className="text-[10px] text-cyan-300 hover:underline">重算</button>
                      )}
                    </div>
                    <input
                      type="number"
                      min="0"
                      step="1"
                      value={amount}
                      onChange={(e) => { setAmountManual(true); setAmount(e.target.value); }}
                      placeholder="自動試算"
                      className="w-full bg-slate-800 border border-yellow-500/50 rounded-lg px-2.5 py-2 text-sm font-mono text-white focus:outline-none focus:border-yellow-400"
                    />
                  </div>
                </div>
                {!isUS && (
                  <label className="inline-flex items-center gap-2 text-[11px] text-slate-300 cursor-pointer select-none">
                    <input
                      type="checkbox"
                      checked={applyFeeTax}
                      onChange={(e) => { setAmountManual(false); setApplyFeeTax(e.target.checked); }}
                      className="rounded border-slate-600 bg-slate-800 text-blue-500"
                    />
                    自動{direction === '買入' ? '加計預估手續費' : '扣除預估手續費與證交稅'}（折扣 {feeDiscount === 1 ? '無' : `${(feeDiscount * 10).toFixed(1)} 折`}）
                  </label>
                )}
              </div>
            )}

            {buyPreviewText && <div className="text-[11px] text-emerald-300 font-mono">📊 {buyPreviewText}</div>}
            {exceedWarning && (
              <div className="text-[11px] text-amber-300 bg-amber-950/40 border border-amber-500/40 rounded px-2.5 py-1.5">
                ⚠️ 填寫的數量超過目前帳面持有上限，帳本結算時將自動以剩餘持股／餘額為上限扣減。
              </div>
            )}
            {direction === '出清' && !isCash && (
              <div className="text-[11px] text-cyan-300">
                ℹ️ 出清後系統將自動歸零成本、結算已實現損益，並重置波段高點、鎖利旗標與右側確認邊界。
              </div>
            )}
          </div>

          {/* 策略標籤與新標的預設策略 */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-slate-300 mb-1">4. 交易策略標籤</label>
              <select
                value={strategyOption}
                onChange={(e) => setStrategyOption(e.target.value)}
                className="w-full bg-slate-900 border border-slate-600 rounded-lg px-3 py-2 text-xs text-white focus:outline-none focus:border-blue-400"
              >
              {(isCash ? (direction === '買入' ? ['定存'] : (direction === '減碼' ? ['轉投股市', '提領'] : ['其他出清', '定存到期'])) : (TRADE_STRATEGY_OPTIONS[direction] || ['基礎買入'])).map(opt => (
                <option key={opt} value={opt}>{opt}</option>
              ))}
              <option value="__CUSTOM__">自訂策略文字...</option>
              </select>
              {strategyOption === '__CUSTOM__' && (
                <input
                  type="text"
                  value={customStrategy}
                  onChange={(e) => setCustomStrategy(e.target.value)}
                  placeholder="輸入自訂策略名稱"
                  className="mt-2 w-full bg-slate-900 border border-slate-600 rounded-lg px-3 py-1.5 text-xs text-white focus:outline-none focus:border-blue-400"
                />
              )}
            </div>

            {!isCash && isBrandNewSymbol && (
              <div>
                <label className="block text-xs font-semibold text-slate-300 mb-1">新標的預設策略分類</label>
                <div className="flex gap-2">
                  <select
                    value={profile}
                    onChange={(e) => setProfile(e.target.value)}
                    className="flex-1 bg-slate-900 border border-slate-600 rounded-lg px-2.5 py-2 text-xs text-white focus:outline-none focus:border-blue-400"
                  >
                    <option value="MARKET_CORE">市值型核心</option>
                    <option value="BOND_CORE">債券型核心</option>
                    <option value="THEME_SATELLITE">主題型衛星</option>
                  </select>
                  <button
                    type="button"
                    onClick={() => setAutoAnalyze(!autoAnalyze)}
                    className={`px-2.5 rounded-lg border text-[11px] font-semibold whitespace-nowrap ${autoAnalyze ? 'bg-purple-900/60 border-purple-400 text-purple-200' : 'bg-slate-900 border-slate-600 text-slate-400'}`}
                  >
                    {autoAnalyze ? 'AI:ON' : 'AI:OFF'}
                  </button>
                </div>
              </div>
            )}
          </div>

          {/* V58.9：交易備註 (Note) */}
          <div>
            <label className="block text-xs font-semibold text-slate-300 mb-1">
              5. 交易備註 (Note，選填)
            </label>
            <input
              type="text"
              maxLength={200}
              value={note}
              onChange={(e) => setNote(e.target.value)}
              placeholder={isCash ? '例如：活存轉入／銀行高利定存利率與到期日' : '例如：券商手續費、除息前買進、觸發右側確認、定存轉投入'}
              className="w-full bg-slate-900 border border-slate-600 rounded-lg px-3 py-2 text-xs text-white focus:outline-none focus:border-blue-400"
            />
          </div>

          {/* 寫入預覽 */}
          <div className="bg-slate-900/80 border border-slate-700/80 rounded-lg px-3 py-2 text-[11px] font-mono text-slate-300">
            <span className="text-slate-500 block text-[10px] mb-0.5">寫入「my_investments」資料預覽：</span>
            {date || '--'} ｜ <b className="text-white">{symClean || '--'}</b> ({name || '--'}) ｜ <b className={direction === '買入' ? 'text-emerald-300' : direction === '減碼' ? 'text-amber-300' : 'text-rose-300'}>{direction}</b> ｜ {isCash && !isForeignCash ? formatCurrency(numAmount) : `${numShares || 0}股 @ ${numPrice || 0} (${formatCurrency(numAmount)})`} ｜ {finalStrategy || '--'}{note.trim() ? ` ｜ 備註:${note.trim()}` : ''}
          </div>

          {formError && (
            <div className="bg-rose-950/60 border border-rose-500/60 rounded-lg px-3 py-2 text-xs text-rose-200">
              {formError}
            </div>
          )}

          <div className="flex items-center justify-end gap-2 pt-1">
            <button
              type="button"
              disabled={isSubmitting}
              onClick={onClose}
              className="px-4 py-2 rounded-lg bg-slate-700 hover:bg-slate-600 text-slate-200 text-xs font-semibold transition-colors disabled:opacity-40"
            >
              取消
            </button>
            <button
              type="submit"
              disabled={isSubmitting || !gasWebAppUrl?.trim()}
              className="px-5 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold flex items-center gap-1.5 shadow-lg transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
            >
              {isSubmitting ? <Loader2 className="w-4 h-4 animate-spin" /> : <Save className="w-4 h-4" />}
              {isSubmitting ? '寫入 Google 表單中...' : '確認並寫入 Google 表單'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};

const evaluateMacroAdvice = (m, fallback10Y) => {
  const cpi = m?.usCpiYoY?.value ?? null;
  const fed = m?.fedRate?.value ?? null;
  const y10 = m?.us10Y?.value ?? (fallback10Y != null ? Number(fallback10Y) : null);
  const vix = m?.vix?.value ?? null;
  const twiiPct = m?.twii?.changePct ?? null;
  const spread = m?.spread10Y2Y?.value ?? null;
  const unrate = m?.usUnrate?.value ?? null;
  const sahmVal = m?.usUnrate?.sahmValue != null ? Number(m.usUnrate.sahmValue) : null;
  const isSahmTriggered = Boolean(m?.usUnrate?.isSahmTriggered === true || (sahmVal != null && sahmVal >= 0.5));
  const dxy = m?.dxy?.value ?? null;
  const dxyPct = m?.dxy?.changePct ?? null;

  let inflationLevel = 'green';
  let inflationBadge = '綠燈：通膨受控';
  if (cpi != null && ((fed != null && cpi > fed) || cpi >= 3.3)) {
    inflationLevel = 'red';
    inflationBadge = cpi >= 3.5 ? '紅燈：通膨反彈' : '紅燈：通膨偏高';
  } else if (cpi != null && cpi > 2.4) {
    inflationLevel = 'yellow';
    inflationBadge = '黃燈：通膨黏著';
  }
  const cpiCompare = cpi != null && fed != null ? (cpi > fed ? '>' : cpi < fed ? '<' : '=') : '/';
  const inflationText = cpi != null || fed != null
    ? `CPI ${cpi != null ? cpi.toFixed(2) + '%' : '--'} ${cpiCompare} Fed ${fed != null ? fed.toFixed(2) + '%' : '--'}`
    : 'CPI -- / Fed --';

  let bondLevel = 'green';
  let bondBadge = '綠燈：估值友善';
  if (y10 != null && y10 >= 4.5) {
    bondLevel = 'red';
    bondBadge = '紅燈：壓抑估值';
  } else if (y10 != null && y10 >= 3.8) {
    bondLevel = 'yellow';
    bondBadge = '黃燈：高檔震盪';
  }
  const bondText = `10Y 美債 ${y10 != null ? y10.toFixed(2) + '%' : '--'}`;

  let sentimentLevel = 'green';
  let sentimentBadge = '綠燈：情緒平穩';
  if ((vix != null && vix >= 25) || (twiiPct != null && twiiPct <= -2.0)) {
    sentimentLevel = 'red';
    sentimentBadge = '紅燈：恐慌警戒';
  } else if ((vix != null && vix >= 18) || (twiiPct != null && twiiPct <= -0.8)) {
    sentimentLevel = 'yellow';
    sentimentBadge = '黃燈：波動升溫';
  }
  const sentimentMain = `VIX ${vix != null ? vix.toFixed(2) : '--'} / 台股`;
  const sentimentAccent = twiiPct != null ? `${twiiPct >= 0 ? '+' : ''}${twiiPct.toFixed(2)}%` : '--';
  const sentimentAccentColor = twiiPct != null ? (twiiPct >= 0 ? 'text-red-400' : 'text-emerald-400') : 'text-slate-400';

  let spreadLevel = 'green';
  let spreadBadge = '綠燈：曲線健康';
  if (spread != null && spread < 0) {
    spreadLevel = 'red';
    spreadBadge = '紅燈：倒掛警戒';
  } else if (spread != null && (spread <= 0.4 || (y10 != null && y10 >= 4.5))) {
    spreadLevel = 'yellow';
    spreadBadge = y10 != null && y10 >= 4.5 ? '黃燈：熊陡結構' : '黃燈：利差偏窄';
  }
  const spreadAccent = spread != null ? `${spread >= 0 ? '+' : ''}${spread.toFixed(2)}%` : '--';
  const spreadAccentColor = spreadLevel === 'red' ? 'text-red-400' : spreadLevel === 'yellow' ? 'text-amber-300' : 'text-emerald-400';

  let jobLevel = 'green';
  let jobBadge = '綠燈：實體支撐';
  if (unrate != null && unrate >= 4.8) {
    jobLevel = 'red';
    jobBadge = '紅燈：就業惡化';
  } else if (unrate != null && unrate >= 4.3) {
    jobLevel = 'yellow';
    jobBadge = '黃燈：就業降溫';
  }
  const jobAccent = unrate != null ? `${unrate.toFixed(1)}%` : '--';
  const jobAccentColor = jobLevel === 'red' ? 'text-red-400' : jobLevel === 'yellow' ? 'text-amber-300' : 'text-emerald-400';

  let dxyLevel = 'green';
  let dxyBadge = '綠燈：資金寬鬆';
  if (dxy != null && dxy >= 106) {
    dxyLevel = 'red';
    dxyBadge = '紅燈：強勢吸金';
  } else if (dxy != null && dxy >= 102) {
    dxyLevel = 'yellow';
    dxyBadge = '黃燈：美元偏強';
  }
  const dxyMain = `DXY ${dxy != null ? dxy.toFixed(2) : '--'}`;
  const dxyAccent = dxyPct != null ? `(${dxyPct >= 0 ? '+' : ''}${dxyPct.toFixed(2)}%)` : '';
  const dxyAccentColor = dxyLevel === 'red' ? 'text-red-400' : dxyLevel === 'yellow' ? 'text-amber-300' : 'text-emerald-400';

  const cards = [
    { title: '通膨壓力', mainText: inflationText, level: inflationLevel, badge: inflationBadge },
    { title: '長債殖利率', mainText: bondText, level: bondLevel, badge: bondBadge },
    { title: '市場情緒', mainText: sentimentMain, accentText: sentimentAccent, accentColorClass: sentimentAccentColor, level: sentimentLevel, badge: sentimentBadge },
    { title: '殖利率利差', mainText: '10Y-2Y', accentText: spreadAccent, accentColorClass: spreadAccentColor, level: spreadLevel, badge: spreadBadge },
    { title: '美元指數 (資金流向)', mainText: dxyMain, accentText: dxyAccent, accentColorClass: dxyAccentColor, level: dxyLevel, badge: dxyBadge },
    { title: '就業市場', mainText: '失業率', accentText: jobAccent, accentColorClass: jobAccentColor, level: jobLevel, badge: jobBadge }
  ];

  const redCount = cards.filter(c => c.level === 'red').length;
  const yellowCount = cards.filter(c => c.level === 'yellow').length;

  // V58.7：衰退期實體經濟確認門檻（避免就業仍健康且曲線未倒掛時，僅因台股單日重挫湊滿 4 紅燈而誤判衰退）
  const hasRealEconomyWeakness = (unrate != null && unrate >= 4.3) || isSahmTriggered;
  const isCurveInverted = spread != null && spread < 0;
  const hasRecessionConfirm = hasRealEconomyWeakness || isCurveInverted;

  let cyclePhase = 'EXPANSION';
  let cycleAngle = 55;
  let positionLabel = '溫和擴張．觀察區';
  let positionTone = 'yellow';
  let strategyTip = '股債平衡 ｜ 核心紀律定期定額 ｜ 衛星逢低分批加碼';

  if (unrate != null && unrate >= 5.0 && (isCurveInverted || (vix != null && vix >= 28))) {
    cyclePhase = 'DEPRESSION';
    cycleAngle = 225;
    positionLabel = '景氣築底．深蹲佈局';
    positionTone = 'purple';
    strategyTip = '深蹲承接核心 ｜ 佈局長債鎖定高息 ｜ 依右側確認分批消化現金';
  } else if ((isCurveInverted && unrate != null && unrate >= 4.5) || (isSahmTriggered && redCount >= 2) || (redCount >= 4 && hasRecessionConfirm)) {
    cyclePhase = 'RECESSION';
    cycleAngle = 132;
    positionLabel = '景氣放緩．衰退警戒';
    positionTone = 'red';
    strategyTip = '高度防禦 ｜ 核心停買不殺低 ｜ 降低衛星並拉高長債與現金比重';
  } else if (redCount >= 2 || inflationLevel === 'red' || bondLevel === 'red') {
    cyclePhase = 'EXPANSION';
    cycleAngle = redCount >= 4 ? 76 : 66;
    positionLabel = '高通膨修正．警戒區';
    positionTone = 'red';
    strategyTip = '防禦優先 ｜ 衛星嚴守停損 ｜ 核心保留現金分批佈局';
  } else if ((fed != null && fed <= 3.5) && inflationLevel === 'green' && spreadLevel === 'green') {
    cyclePhase = 'RECOVERY';
    cycleAngle = 315;
    positionLabel = '寬鬆復甦．起漲佈局';
    positionTone = 'green';
    strategyTip = '積極偏多 ｜ 核心與成長股同步加碼 ｜ 把握景氣復甦主升段';
  } else if (redCount === 0 && yellowCount <= 1) {
    cyclePhase = 'EXPANSION';
    cycleAngle = 38;
    positionLabel = '穩健擴張．順風區';
    positionTone = 'green';
    strategyTip = '順勢偏多 ｜ 核心續抱放大獲利 ｜ 留意高檔乖離控管風險';
  }

  const beaconSummary = cards.map(c => `${c.title.replace(' (資金流向)', '')}(${c.badge})`).join('、');

  return { cyclePhase, cycleAngle, positionLabel, positionTone, strategyTip, cards, redCount, yellowCount, beaconSummary };
};

const formatCurrency = (value) => new Intl.NumberFormat('zh-TW', { style: 'currency', currency: 'TWD', minimumFractionDigits: 0, maximumFractionDigits: 0 }).format(value || 0);
const formatPercent = (value) => `${((value || 0) * 100).toFixed(2)}%`;
const formatPrice = (value) => {
  if (typeof value === 'number') return value.toFixed(2);
  if (Array.isArray(value)) return value.map(v => typeof v === 'number' ? v.toFixed(2) : String(v)).join(' - ');
  if (typeof value === 'object' && value !== null) return ''; 
  return value ? String(value) : '0.00';
};

const getResponsiveFontSize = (text) => {
  const str = String(text); 
  const len = str.length;
  if (len > 25) return 'text-xs';
  if (len > 18) return 'text-sm';
  if (len > 14) return 'text-base';
  if (len > 11) return 'text-lg';
  if (len > 9) return 'text-xl';
  return 'text-2xl';
};

const delay = (ms) => new Promise(resolve => setTimeout(resolve, ms));

const getTaipeiTime = () => {
  const parts = new Intl.DateTimeFormat('en-US', {
    timeZone: 'Asia/Taipei',
    year: 'numeric', month: 'numeric', day: 'numeric',
    hour: 'numeric', minute: 'numeric', weekday: 'short', hour12: false
  }).formatToParts(new Date());
  let hash = {};
  parts.forEach(p => { hash[p.type] = p.value; });
  return {
    y: parseInt(hash.year), m: parseInt(hash.month), d: parseInt(hash.day),
    h: parseInt(hash.hour) % 24, min: parseInt(hash.minute)
  };
};

const getLogicalTradingDate = (holidays = [], isEodApi = false) => {
  const { y, m, d, h, min } = getTaipeiTime();
  let dt = new Date(y, m - 1, d);
  const currentMinutes = h * 60 + min;

  if (currentMinutes < 540 || (isEodApi && currentMinutes < 900)) {
    dt.setDate(dt.getDate() - 1);
  }

  while (true) {
    const dayOfWeek = dt.getDay();
    const yStr = dt.getFullYear();
    const mStr = String(dt.getMonth() + 1).padStart(2, '0');
    const dStr = String(dt.getDate()).padStart(2, '0');
    const compactStr = `${yStr}${mStr}${dStr}`;
    if (dayOfWeek === 0 || dayOfWeek === 6 || holidays.includes(compactStr)) {
      dt.setDate(dt.getDate() - 1);
    } else {
      return `${yStr}-${mStr}-${dStr}`;
    }
  }
};

const getTodayDate = () => getLogicalTradingDate(['20240228', '20250228', '20260227', '20260403', '20260406', '20260501', '20261231'], false);

const getTodayTaipeiDateStr = () => new Intl.DateTimeFormat('en-CA', {
  timeZone: 'Asia/Taipei', year: 'numeric', month: '2-digit', day: '2-digit'
}).format(new Date());

const isTaiwanTradingHours = (holidays = []) => {
  const { y, m, d, h, min } = getTaipeiTime();
  const dt = new Date(y, m - 1, d);
  const day = dt.getDay();
  const compactStr = `${y}${String(m).padStart(2, '0')}${String(d).padStart(2, '0')}`;
  if (day >= 1 && day <= 5 && !holidays.includes(compactStr)) {
    const currentMinutes = h * 60 + min;
    return currentMinutes >= 540 && currentMinutes <= 810;
  }
  return false;
};

const getPureCode = (symbol) => {
  if (!symbol) return '';
  return String(symbol).toUpperCase().replace(/\.TWO$|\.TW$/i, '').trim();
};

const extractSpreadsheetId = (url) => {
  if (!url) return null;
  const clean = String(url).trim();
  if (clean.includes('/spreadsheets/d/e/')) return null;
  const match = clean.match(/\/spreadsheets\/d\/([a-zA-Z0-9-_]+)/);
  return match ? match[1] : null;
};

const getAiCache = () => { try { return JSON.parse(localStorage.getItem('gemini_analysis_cache') || '{}'); } catch { return {}; } };
const updateAiCache = (symbol, data, dataDate) => { 
  const today = getTodayDate();
  const cache = getAiCache();
  const existing = cache[symbol] || {};
  const newEntry = { date: today, ...existing, ...data, dataDate }; 
  const newCache = { ...cache, [symbol]: newEntry };
  localStorage.setItem('gemini_analysis_cache', JSON.stringify(newCache));
};

const getPriceCache = () => { try { return JSON.parse(localStorage.getItem('investment_price_cache') || '{}'); } catch { return {}; } };
const savePriceCache = (newPrices, extraData) => {
  const cache = getPriceCache();
  const today = getTodayDate();
  const updatedCache = { ...cache };
  Object.keys(newPrices).forEach(symbol => {
    const extra = extraData?.[symbol] || {};
    updatedCache[symbol] = {
      ...(updatedCache[symbol] || {}),
      price: newPrices[symbol],
      date: today,
      ...(extra.nav !== undefined ? { nav: extra.nav, navSource: extra.navSource } : {}),
      ...(extra.yield !== undefined ? { yield: extra.yield, yieldSource: extra.yieldSource } : {}),
      ...(extra.prevClose !== undefined ? { prevClose: extra.prevClose } : {})
    };
  });
  try {
    localStorage.setItem('investment_price_cache', JSON.stringify(updatedCache));
  } catch (e) {}
};

// V58.3：統一將雲端報告時間（含 ISO UTC ...Z、中文上下午、斜線格式）精準正規化為 UTC+8 台北時間
const formatReportTimeTaipei = (raw) => {
  if (!raw) return '';
  const str = String(raw).trim();
  if (!str) return '';

  // 1. ISO 8601 含時區字串 (如 GAS JSON.stringify 輸出之 2026-12-23T04:00:05.000Z)
  if (/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}(:\d{2})?(\.\d+)?(Z|[+-]\d{2}:?\d{2})$/i.test(str)) {
    const dt = new Date(str);
    if (!isNaN(dt.getTime())) {
      return new Intl.DateTimeFormat('sv-SE', {
        timeZone: 'Asia/Taipei',
        year: 'numeric', month: '2-digit', day: '2-digit',
        hour: '2-digit', minute: '2-digit', second: '2-digit',
        hour12: false
      }).format(dt);
    }
  }

  // 2. 中文上午／下午格式 (如 gviz CSV 輸出 2026/12/23 下午 12:05:30)
  const zhMatch = str.match(/^(\d{4})[\/\-](\d{1,2})[\/\-](\d{1,2})\s*(上午|下午)\s*(\d{1,2}):(\d{1,2})(?::(\d{1,2}))?/);
  if (zhMatch) {
    const [, y, mo, d, ampm, hhRaw, mm, ss = '00'] = zhMatch;
    let hh = parseInt(hhRaw, 10);
    if (ampm === '下午' && hh < 12) hh += 12;
    if (ampm === '上午' && hh === 12) hh = 0;
    return `${y}-${mo.padStart(2, '0')}-${d.padStart(2, '0')} ${String(hh).padStart(2, '0')}:${mm.padStart(2, '0')}:${ss.padStart(2, '0')}`;
  }

  // 3. 一般 YYYY/MM/DD HH:mm:ss 或 YYYY-M-D H:m:s
  const stdMatch = str.match(/^(\d{4})[\/\-](\d{1,2})[\/\-](\d{1,2})(?:[\sT]+(\d{1,2}):(\d{1,2})(?::(\d{1,2}))?)?/);
  if (stdMatch) {
    const [, y, mo, d, hh, mm, ss = '00'] = stdMatch;
    const datePart = `${y}-${mo.padStart(2, '0')}-${d.padStart(2, '0')}`;
    if (hh === undefined) return datePart;
    return `${datePart} ${hh.padStart(2, '0')}:${mm.padStart(2, '0')}:${ss.padStart(2, '0')}`;
  }

  return str;
};

// V58.3：推算上一個台灣交易日 (用於偵測前一日 K 線是否遺失)
const getPreviousTradingDate = (holidays = [], refDateStr = null) => {
  const baseStr = refDateStr || getLogicalTradingDate(holidays, false);
  const [y, m, d] = baseStr.split('-').map(Number);
  const dt = new Date(y, m - 1, d);
  dt.setDate(dt.getDate() - 1);
  while (true) {
    const dow = dt.getDay();
    const yStr = dt.getFullYear();
    const mStr = String(dt.getMonth() + 1).padStart(2, '0');
    const dStr = String(dt.getDate()).padStart(2, '0');
    if (dow === 0 || dow === 6 || holidays.includes(`${yStr}${mStr}${dStr}`)) {
      dt.setDate(dt.getDate() - 1);
    } else {
      return `${yStr}-${mStr}-${dStr}`;
    }
  }
};

// V58.3：本地 30 日已驗證 K 線防退化快取（防止 Yahoo 偶發漏給前一日交易資料）
const getRecentKlinesBackup = (symbol) => {
  try {
    const all = JSON.parse(localStorage.getItem('alpha_recent_klines_cache') || '{}');
    return Array.isArray(all[symbol]) ? all[symbol] : [];
  } catch { return []; }
};

const saveRecentKlinesBackup = (symbol, points = []) => {
  if (!symbol || !Array.isArray(points) || points.length === 0) return;
  try {
    const all = JSON.parse(localStorage.getItem('alpha_recent_klines_cache') || '{}');
    const validRecent = points
      .filter(p => p && p.date && p.close > 0 && !p.isPatched && !p.isPrevClosePatched)
      .slice(-30)
      .map(p => ({ date: p.date, open: p.open, high: p.high, low: p.low, close: p.close, volume: p.volume || 0, ts: p.ts }));
    all[symbol] = validRecent;
    localStorage.setItem('alpha_recent_klines_cache', JSON.stringify(all));
  } catch (e) {}
};

// V58.3：解析民國年日期 (如 115/12/22 或 115/12/22＊)
const parseRocDateStr = (raw) => {
  const clean = String(raw || '').replace(/[^\d\/]/g, '');
  const parts = clean.split('/');
  if (parts.length !== 3) return null;
  let y = parseInt(parts[0], 10);
  const m = parseInt(parts[1], 10);
  const d = parseInt(parts[2], 10);
  if (isNaN(y) || isNaN(m) || isNaN(d)) return null;
  if (y < 1911) y += 1911;
  return `${y}-${String(m).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
};

const parseCleanNum = (raw) => {
  const s = String(raw ?? '').replace(/,/g, '').replace(/[^\d.\-]/g, '').trim();
  if (!s || s === '-' || s === '.') return null;
  const v = parseFloat(s);
  return isNaN(v) ? null : v;
};

// V58.3：前端備援直抓 TWSE / TPEx 官方當月日線 (當無 GAS 時補齊前一日交易資料)
const fetchTwOfficialMonthlyOhlcFrontend = async (symbol) => {
  const upper = String(symbol || '').toUpperCase();
  const isTwListed = upper.endsWith('.TW');
  const isTwOtc = upper.endsWith('.TWO');
  if (!isTwListed && !isTwOtc) return [];
  const pureCode = getPureCode(upper);
  const { y, m, d } = getTaipeiTime();
  const months = [{ year: y, month: m }];
  if (d <= 7) {
    months.unshift({ year: m === 1 ? y - 1 : y, month: m === 1 ? 12 : m - 1 });
  }
  const results = [];
  for (const ym of months) {
    try {
      if (isTwListed) {
        const dateParam = `${ym.year}${String(ym.month).padStart(2, '0')}01`;
        const json = await smartFetch(`https://www.twse.com.tw/exchangeReport/STOCK_DAY?response=json&date=${dateParam}&stockNo=${encodeURIComponent(pureCode)}`, 'json', 6000);
        if (json?.stat === 'OK' && Array.isArray(json.data)) {
          json.data.forEach(row => {
            const dStr = parseRocDateStr(row[0]);
            const c = parseCleanNum(row[6]);
            if (!dStr || c == null || c <= 0) return;
            const o = parseCleanNum(row[3]) || c;
            const h = Math.max(parseCleanNum(row[4]) || c, o, c);
            const l = Math.min(parseCleanNum(row[5]) || c, o, c);
            const v = parseCleanNum(row[1]) || 0;
            results.push({ date: dStr, open: o, high: h, low: l, close: c, volume: v, ts: new Date(`${dStr}T05:30:00Z`).getTime() });
          });
        }
      } else {
        const dateParam = `${ym.year}/${String(ym.month).padStart(2, '0')}/01`;
        const json = await smartFetch(`https://www.tpex.org.tw/www/zh-tw/afterTrading/tradingStock?code=${encodeURIComponent(pureCode)}&date=${encodeURIComponent(dateParam)}&response=json`, 'json', 6000);
        const table = json?.tables?.[0];
        if (Array.isArray(table?.data)) {
          const fields = table.fields || [];
          let dateIdx = 0, volIdx = 1, openIdx = 3, highIdx = 4, lowIdx = 5, closeIdx = 6, volUnit = 1000;
          fields.forEach((f, idx) => {
            const ft = String(f || '');
            if (ft.includes('日期')) dateIdx = idx;
            else if (ft.includes('開盤')) openIdx = idx;
            else if (ft.includes('最高')) highIdx = idx;
            else if (ft.includes('最低')) lowIdx = idx;
            else if (ft.includes('收盤')) closeIdx = idx;
            else if (ft.includes('成交') && (ft.includes('股') || ft.includes('張'))) {
              volIdx = idx;
              volUnit = (ft.includes('仟') || ft.includes('千') || ft.includes('張')) ? 1000 : 1;
            }
          });
          table.data.forEach(row => {
            const dStr = parseRocDateStr(row[dateIdx]);
            const c = parseCleanNum(row[closeIdx]);
            if (!dStr || c == null || c <= 0) return;
            const o = parseCleanNum(row[openIdx]) || c;
            const h = Math.max(parseCleanNum(row[highIdx]) || c, o, c);
            const l = Math.min(parseCleanNum(row[lowIdx]) || c, o, c);
            const rawV = parseCleanNum(row[volIdx]) || 0;
            results.push({ date: dStr, open: o, high: h, low: l, close: c, volume: Math.round(rawV * volUnit), ts: new Date(`${dStr}T05:30:00Z`).getTime() });
          });
        }
      }
    } catch (e) {}
  }
  return results;
};

const withTimer = async (label, fn, logFn = null) => {
  const t0 = performance.now();
  try {
    const res = await fn();
    const ms = Math.round(performance.now() - t0);
    if (typeof logFn === 'function') logFn('info', 'API', `${label} 完成 (${ms}ms)`);
    return res;
  } catch (err) {
    const ms = Math.round(performance.now() - t0);
    if (typeof logFn === 'function') logFn('warn', 'API', `${label} 失敗 (${ms}ms): ${err?.message || err}`);
    throw err;
  }
};

const renderShape = (shape, cx, cy, color, r = 5) => {
  switch (shape) {
    case 'circle':
      return <circle cx={cx} cy={cy} r={r} fill={color} stroke="#ffffff" strokeWidth="1" />;
    case 'triangle':
      return <polygon points={`${cx},${cy - r * 1.2} ${cx - r * 1.1},${cy + r} ${cx + r * 1.1},${cy + r}`} fill={color} stroke="#ffffff" strokeWidth="1" />;
    case 'diamond':
      return <polygon points={`${cx},${cy - r * 1.2} ${cx + r * 1.2},${cy} ${cx},${cy + r * 1.2} ${cx - r * 1.2},${cy}`} fill={color} stroke="#ffffff" strokeWidth="1" />;
    case 'square':
      return <rect x={cx - r} y={cy - r} width={r * 2} height={r * 2} fill={color} stroke="#ffffff" strokeWidth="1" />;
    case 'hexagon': {
      const pts = [0, 60, 120, 180, 240, 300].map(deg => {
        const rad = (deg * Math.PI) / 180;
        return `${cx + r * 1.15 * Math.cos(rad)},${cy + r * 1.15 * Math.sin(rad)}`;
      }).join(' ');
      return <polygon points={pts} fill={color} stroke="#ffffff" strokeWidth="1" />;
    }
    case 'star': {
      const pts = [0, 36, 72, 108, 144, 180, 216, 252, 288, 324].map((deg, idx) => {
        const rad = ((deg - 90) * Math.PI) / 180;
        const radLen = idx % 2 === 0 ? r * 1.3 : r * 0.55;
        return `${cx + radLen * Math.cos(rad)},${cy + radLen * Math.sin(rad)}`;
      }).join(' ');
      return <polygon points={pts} fill={color} stroke="#ffffff" strokeWidth="0.8" />;
    }
    default:
      return (
        <g stroke={color} strokeWidth="2" strokeLinecap="round">
          <line x1={cx - r} y1={cy - r} x2={cx + r} y2={cy + r} />
          <line x1={cx + r} y1={cy - r} x2={cx - r} y2={cy + r} />
        </g>
      );
  }
};

const smartFetch = async (targetUrl, returnType = 'json', timeoutMs = 6000, parentSignal = null) => {
  if (parentSignal?.aborted) throw new Error('AbortError: 手動中止');
  const encoded = encodeURIComponent(targetUrl);
  const cb = Date.now();
  const proxies = [
    { url: `https://api.allorigins.win/raw?url=${encoded}&disableCache=true&_cb=${cb}`, type: 'raw' },
    { url: `https://corsproxy.io/?url=${encoded}`, type: 'raw' },
    { url: `https://api.codetabs.com/v1/proxy?quest=${encoded}&_cb=${cb}`, type: 'raw' },
    { url: `https://api.allorigins.win/get?url=${encoded}&disableCache=true&_cb=${cb}`, type: 'wrapper' }
  ];

  try {
    const customProxy = localStorage.getItem('custom_proxy_url');
    if (customProxy && customProxy.trim() !== '') {
      const pUrl = customProxy.trim();
      const finalUrl = pUrl.includes('?')
        ? (pUrl.endsWith('=') ? pUrl + encoded : pUrl + '&url=' + encoded)
        : pUrl + '?url=' + encoded;
      proxies.unshift({ url: finalUrl, type: 'raw' });
    }
  } catch (e) {}

  for (const proxy of proxies) {
    if (parentSignal?.aborted) throw new Error('AbortError: 手動中止');
    let proxyAbortHandler = null;
    try {
      const controller = new AbortController();
      const tid = setTimeout(() => controller.abort(), timeoutMs);
      if (parentSignal) {
        proxyAbortHandler = () => controller.abort();
        parentSignal.addEventListener('abort', proxyAbortHandler);
      }

      const res = await fetch(proxy.url, { method: 'GET', credentials: 'omit', cache: 'no-store', signal: controller.signal });
      const text = await res.text();
      clearTimeout(tid);
      if (parentSignal && proxyAbortHandler) parentSignal.removeEventListener('abort', proxyAbortHandler);

      let resultData = null;
      if (proxy.type === 'wrapper') {
        const wrapper = JSON.parse(text);
        if (wrapper.status && wrapper.status.http_code >= 400) throw new Error(`Wrapper HTTP ${wrapper.status.http_code}`);
        const contentText = wrapper.contents;
        if (!contentText) throw new Error('Empty wrapper contents');
        resultData = returnType === 'json' ? (typeof contentText === 'string' ? JSON.parse(contentText) : contentText) : contentText;
      } else {
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        if (returnType === 'text' && (targetUrl.includes('.csv') || targetUrl.includes('output=csv')) && text.trim().toLowerCase().startsWith('<')) {
          throw new Error('Proxy returned HTML instead of CSV');
        }
        resultData = returnType === 'json' ? JSON.parse(text) : text;
      }
      return resultData; 
    } catch (e) {
      if (parentSignal && proxyAbortHandler) parentSignal.removeEventListener('abort', proxyAbortHandler);
      if (parentSignal?.aborted) throw new Error('AbortError: 手動中止');
    }
  }
  return null;
};

const fetchOfficialDataWithDegradation = async (url, parentSignal = null) => {
  if (parentSignal?.aborted) throw new Error('AbortError: 手動中止');
  const isHugeFile = url.includes('STOCK_DAY_ALL') || url.includes('BWIBBU_ALL') || url.includes('tpex_mainboard_quotes');
  try {
    const controller = new AbortController();
    const id = setTimeout(() => controller.abort(), 2000); 
    const bypassUrl = url.includes('?') ? `${url}&_t=${Date.now()}` : `${url}?_t=${Date.now()}`;
    const res = await fetch(bypassUrl, { method: 'GET', credentials: 'omit', cache: 'no-store', signal: controller.signal });
    const text = await res.text();
    clearTimeout(id);
    if (res.ok && !text.trim().toLowerCase().startsWith('<html')) {
      try { return JSON.parse(text); } catch(e) {}
    }
  } catch(e) {}
  if (isHugeFile) return null;
  return await smartFetch(url, 'json', 4500, parentSignal); 
};

const fetchTradingEconomicsYields = async (parentSignal = null) => {
  try {
    const html = await smartFetch('https://tradingeconomics.com/united-states/government-bond-yield', 'text', 6000, parentSignal);
    if (typeof html !== 'string') return {};
    const extractYield = (code) => {
      const regex = new RegExp(`data-symbol="${code}"[\\s\\S]*?id="p"[^>]*>([\\d.]+)`, 'i');
      const match = html.match(regex);
      return match ? parseFloat(match[1]) : null;
    };
    return { '10Y': extractYield('USGG10YR:IND'), '20Y': extractYield('USGG20YR:IND'), '30Y': extractYield('USGG30YR:IND') };
  } catch (e) { return {}; }
};

const calculateSMA = (data, period) => data.map((item, index, arr) => { if (index < period - 1) return { ...item, [`MA${period}`]: null }; const slice = arr.slice(index - period + 1, index + 1); return { ...item, [`MA${period}`]: slice.reduce((acc, curr) => acc + (curr.close || 0), 0) / period }; });
const calculateEMA = (data, period, key = 'close') => { const k = 2 / (period + 1); let emaArray = new Array(data.length).fill(null); let firstValidIdx = -1; for(let i=0; i<data.length; i++) { if (data[i][key] !== null && data[i][key] !== undefined) { firstValidIdx = i; break; } } if (firstValidIdx === -1 || (data.length - firstValidIdx) < period) return emaArray; let sum = 0; for (let i = 0; i < period; i++) { sum += data[firstValidIdx + i][key]; } emaArray[firstValidIdx + period - 1] = sum / period; for (let i = firstValidIdx + period; i < data.length; i++) { const val = data[i][key]; const prevEma = emaArray[i - 1]; if (val !== null && prevEma !== null) { emaArray[i] = (val - prevEma) * k + prevEma; } } return emaArray; };
const calculateRSI = (data, period) => { let rsiArray = new Array(data.length).fill(null); if (data.length < period + 1) return rsiArray; let changes = []; for (let i = 1; i < data.length; i++) { changes.push(data[i].close - data[i-1].close); } let gains = 0; let losses = 0; for (let i = 0; i < period; i++) { if (changes[i] > 0) gains += changes[i]; else losses += Math.abs(changes[i]); } let avgGain = gains / period; let avgLoss = losses / period; rsiArray[period] = 100 - (100 / (1 + (avgGain / (avgLoss === 0 ? 1 : avgLoss)))); for (let i = period + 1; i < data.length; i++) { const change = changes[i-1]; const gain = change > 0 ? change : 0; const loss = change < 0 ? Math.abs(change) : 0; avgGain = ((avgGain * (period - 1)) + gain) / period; avgLoss = ((avgLoss * (period - 1)) + loss) / period; rsiArray[i] = 100 - (100 / (1 + (avgGain / (avgLoss === 0 ? 1 : avgLoss)))); } return rsiArray; };
const calculateBollingerBands = (data, period = 20, multiplier = 2) => { const sma = calculateSMA(data, period); return data.map((item, i) => { if (i < period - 1) return { ...item, BBU: null, BBL: null, BBM: null }; const slice = data.slice(i - period + 1, i + 1); const mean = sma[i][`MA${period}`]; const variance = slice.map(d => Math.pow(d.close - mean, 2)).reduce((a, b) => a + b, 0) / period; const stdDev = Math.sqrt(variance); return { ...item, BBM: mean, BBU: mean + (multiplier * stdDev), BBL: mean - (multiplier * stdDev) }; }); };
const calculateKD = (data, period = 9) => { let k = 50; let d = 50; return data.map((item, index, arr) => { if (index < period - 1) return { ...item, K: null, D: null }; const slice = arr.slice(index - period + 1, index + 1); const highestHigh = Math.max(...slice.map(d => d.high)); const lowestLow = Math.min(...slice.map(d => d.low)); let rsv = 50; if (highestHigh !== lowestLow) { rsv = ((item.close - lowestLow) / (highestHigh - lowestLow)) * 100; } k = (2/3) * k + (1/3) * rsv; d = (2/3) * d + (1/3) * k; return { ...item, K: k, D: d }; }); };
const calculateMACD = (data) => { const ema12 = calculateEMA(data, 12, 'close'); const ema26 = calculateEMA(data, 26, 'close'); const difArray = data.map((d, i) => ({ ...d, DIF: (ema12[i] === null || ema26[i] === null) ? null : ema12[i] - ema26[i] })); const signalArray = calculateEMA(difArray, 9, 'DIF'); return difArray.map((d, i) => ({ ...d, Signal: signalArray[i], OSC: (d.DIF !== null && signalArray[i] !== null) ? d.DIF - signalArray[i] : null })); };
const calculateATR = (data, period = 20) => {
  const trArr = data.map((item, i) => {
    const c = item.close ?? 0;
    const h = item.high ?? c;
    const l = item.low ?? c;
    if (i === 0) return Math.max(0, h - l);
    const prevC = data[i - 1].close ?? c;
    return Math.max(h - l, Math.abs(h - prevC), Math.abs(l - prevC));
  });
  const atrArr = new Array(data.length).fill(null);
  if (data.length >= period) {
    let sum = 0;
    for (let i = 0; i < period; i++) sum += trArr[i];
    atrArr[period - 1] = sum / period;
    for (let i = period; i < data.length; i++) {
      atrArr[i] = ((atrArr[i - 1] * (period - 1)) + trArr[i]) / period;
    }
  }
  return atrArr;
};
const processTechnicalData = (rawData) => { 
  if (!rawData || rawData.length === 0) return []; 
  let d = calculateSMA(rawData, 5); 
  d = calculateSMA(d, 20); 
  d = calculateSMA(d, 60); 
  d = calculateSMA(d, 120); 
  d = calculateSMA(d, 240); 
  d = calculateKD(d, 9); 
  d = calculateMACD(d); 
  const rsi6 = calculateRSI(d, 6); 
  const rsi12 = calculateRSI(d, 12); 
  const rsi14 = calculateRSI(d, 14);
  const atr20 = calculateATR(d, 20);
  const bbData = calculateBollingerBands(d, 20, 2); 
  return d.map((item, i) => {
    const atrVal = atr20[i];
    const atrPct = (atrVal != null && item.close > 0) ? (atrVal / item.close) * 100 : null;
    return { ...item, ...bbData[i], RSI6: rsi6[i], RSI12: rsi12[i], RSI14: rsi14[i], ATR20: atrVal, ATR20Pct: atrPct, BB_Range: [bbData[i].BBL, bbData[i].BBU] };
  }); 
};

const loadPapaParse = () => {
  return new Promise((resolve, reject) => {
    if (window.Papa) { resolve(window.Papa); return; }
    const script = document.createElement('script');
    script.src = 'https://cdnjs.cloudflare.com/ajax/libs/PapaParse/5.4.1/papaparse.min.js';
    script.onload = () => resolve(window.Papa);
    script.onerror = reject;
    document.head.appendChild(script);
  });
};

const Toast = ({ message, onClose }) => {
  useEffect(() => { const timer = setTimeout(onClose, 3500); return () => clearTimeout(timer); }, [onClose]);
  if (!message) return null;
  return (<div className="fixed bottom-20 md:bottom-10 left-1/2 transform -translate-x-1/2 bg-green-600 text-white px-6 py-3 rounded-lg shadow-lg flex items-center z-[100] animate-fade-in-up"><CheckCircle className="w-5 h-5 mr-2 flex-shrink-0" /><span>{String(message)}</span></div>);
};

const App = () => {
  const [sheetUrl, setSheetUrl] = useState('');
  const [reportSheetUrl, setReportSheetUrl] = useState('');
  const [gasWebAppUrl, setGasWebAppUrl] = useState('');
  const [isSyncingCloud, setIsSyncingCloud] = useState(false);
  const [cloudReports, setCloudReports] = useState({});
  const cloudReportsRef = useRef({});
  const [cloudReportTime, setCloudReportTime] = useState(null);
  const [aiAnalysisType, setAiAnalysisType] = useState('DEFAULT');

  const [geminiApiKey, setGeminiApiKey] = useState(''); 
  const [rawData, setRawData] = useState([]);
  const [portfolioData, setPortfolioData] = useState([]);
  const [loading, setLoading] = useState(false);
  const [priceLoading, setPriceLoading] = useState(false);
  const [loadingMessage, setLoadingMessage] = useState('更新即時股價中...');
  const [error, setError] = useState(null);
  const [lastUpdated, setLastUpdated] = useState(new Date()); 
  const [activeTab, setActiveTab] = useState('overview');

  const [realTimePrices, setRealTimePrices] = useState({});
  const [etfExtraData, setEtfExtraData] = useState({}); 
  const [usdRate, setUsdRate] = useState(1); 
  const [usBondYields, setUsBondYields] = useState({ '10Y': null, '20Y': null, '30Y': null }); 
  const [macroData, setMacroData] = useState(null);
  const [macroLoading, setMacroLoading] = useState(false);
  const [updateError, setUpdateError] = useState(null);
  const [historicalData, setHistoricalData] = useState({});
  const [selectedHistorySymbol, setSelectedHistorySymbol] = useState(null);
  const [historyLoading, setHistoryLoading] = useState(false);
  const [historyError, setHistoryError] = useState(null); 
  const [timeframe, setTimeframe] = useState('1y_1d'); 
  const [isLastTradingDay, setIsLastTradingDay] = useState(false);
  const [twseHolidays, setTwseHolidays] = useState(['20240228', '20250228', '20260227', '20260403', '20260406', '20260501', '20261231']); 

  const [sortConfig, setSortConfig] = useState({ key: 'manual', direction: 'asc' });
  const [customOrder, setCustomOrder] = useState([]);

  const [aiSummary, setAiSummary] = useState(null);
  const [aiDetail, setAiDetail] = useState(null);
  const [isAiSummarizing, setIsAiSummarizing] = useState(false);
  const [aiProgressMsg, setAiProgressMsg] = useState(''); 
  const [isDetailExpanded, setIsDetailExpanded] = useState(true);
  const [usedModel, setUsedModel] = useState(null); 
  const [isCachedResult, setIsCachedResult] = useState(false); 
  const [selectedModel, setSelectedModel] = useState('gemini-4-neon'); 
  const [aiSignals, setAiSignals] = useState({}); 

  const [portfolioHealth, setPortfolioHealth] = useState(null);
  const [isHealthChecking, setIsHealthChecking] = useState(false);
  const [investmentSettings, setInvestmentSettings] = useState({}); 
  const [assetClassifications, setAssetClassifications] = useState({});

  const [rightSideStates, setRightSideStates] = useState({});
  const [yieldRocPaused, setYieldRocPaused] = useState(false);
  const [vixTiltActive, setVixTiltActive] = useState(false);
  const [bearSteepTiltActive, setBearSteepTiltActive] = useState(false);
  const [trailingExecStates, setTrailingExecStates] = useState({});
  const [watchlist, setWatchlist] = useState([]);
  const watchlistRef = useRef([]);
  const rawDataRef = useRef([]);
  const fetchRealTimePricesRef = useRef(null);
  const [newWatchSymbol, setNewWatchSymbol] = useState('');
  const [newWatchName, setNewWatchName] = useState('');
  const [newWatchCategory, setNewWatchCategory] = useState('股票');
  const [newWatchProfile, setNewWatchProfile] = useState('MARKET_CORE');
  const [isTradeModalOpen, setIsTradeModalOpen] = useState(false);
  const [tradeModalPrefill, setTradeModalPrefill] = useState(null);
  const [isSubmittingTrade, setIsSubmittingTrade] = useState(false);
  const [chatMessages, setChatMessages] = useState([{ role: 'assistant', content: '您好！我是您的 AI 投資助理。請試著問我：「核心資產績效如何？」' }]);
  const [chatInput, setChatInput] = useState('');
  const [isChatLoading, setIsChatLoading] = useState(false);
  const chatEndRef = useRef(null);
  const analysisInProgressRef = useRef({});
  const [feeDiscount, setFeeDiscount] = useState(1); 
  const [toast, setToast] = useState(null);
  const [appLogs, setAppLogs] = useState([]); 
  const [customProxyUrl, setCustomProxyUrl] = useState(''); 

  const [showManualPatch, setShowManualPatch] = useState(false);
  const [patchDate, setPatchDate] = useState('');
  const [patchOpen, setPatchOpen] = useState('');
  const [patchHigh, setPatchHigh] = useState('');
  const [patchLow, setPatchLow] = useState('');
  const [patchPrice, setPatchPrice] = useState('');
  const [patchVolume, setPatchVolume] = useState('');
  const [manualKLinesState, setManualKLinesState] = useState({});

  const [zoom, setZoom] = useState({ endIndex: null, count: 80 }); 
  const [activeSubChart, setActiveSubChart] = useState('MACD'); 
  const [hoverIndex, setHoverIndex] = useState(null);
  const [isDragging, setIsDragging] = useState(false);
  const [startX, setStartX] = useState(0);
  const svgRef = useRef(null);
  const touchRef = useRef({ startX: 0, startDist: 0, isPinching: false, isPanning: false });

  const globalAbortRef = useRef(null);
  const logsContainerRef = useRef(null);
  const activeHistorySymbolRef = useRef(null); 
  const fetchingHistoryRef = useRef({});
  const aiAbortControllerRef = useRef(null); 

  const isUiLocked = historyLoading || isAiSummarizing;

  const [isAutoBatchRunning, setIsAutoBatchRunning] = useState(false);
  const [autoBatchProgress, setAutoBatchProgress] = useState('');
  const [enableWebAutoAnalysis, setEnableWebAutoAnalysis] = useState(false);

  const persistRightSideState = useCallback((symbol, stateObj) => {
    setRightSideStates(prev => {
      const next = { ...prev };
      if (!stateObj) delete next[symbol];
      else next[symbol] = stateObj;
      try { localStorage.setItem('alpha_right_side_states', JSON.stringify(next)); } catch (e) {}
      return next;
    });
  }, []);

  const persistYieldRocState = useCallback((paused) => {
    setYieldRocPaused(paused);
    try { localStorage.setItem('alpha_yield_roc_paused', String(paused)); } catch (e) {}
  }, []);
  
  const persistVixTiltState = useCallback((active) => {
    setVixTiltActive(active);
    try { localStorage.setItem('alpha_vix_tilt_active', String(active)); } catch (e) {}
  }, []);

  const persistBearSteepTiltState = useCallback((active) => {
    setBearSteepTiltActive(active);
    try { localStorage.setItem('alpha_bear_steep_tilt_active', String(active)); } catch (e) {}
  }, []);
  
  const syncTrailingExecToSheet = useCallback(async (symbol, tier, executed, waveStartDate = '') => {
    if (!gasWebAppUrl || !gasWebAppUrl.trim()) return;
    try {
      const targetUrl = gasWebAppUrl.trim();
      const params = new URLSearchParams({
        action: 'SET_TRAILING_EXEC',
        symbol,
        tier,
        executed: String(executed),
        waveStartDate
      });
      await fetch(targetUrl + (targetUrl.includes('?') ? '&' : '?') + params.toString(), { method: 'GET', credentials: 'omit', cache: 'no-store' });
    } catch (e) {}
  }, [gasWebAppUrl]);

  const toggleTrailingExecFlag = useCallback((symbol, tier, executed, waveStartDate = '') => {
    const todayStr = getTodayDate();
    setTrailingExecStates(prev => {
      const current = prev[symbol] || {};
      let nextEntry = { ...current, waveStartDate };
      if (tier === 'RESET') nextEntry = { tier1Date: '', tier2Date: '', waveStartDate };
      else if (tier === 'TIER1') nextEntry.tier1Date = executed ? todayStr : '';
      else if (tier === 'TIER2') nextEntry.tier2Date = executed ? todayStr : '';
      const next = { ...prev, [symbol]: nextEntry };
      try { localStorage.setItem('alpha_trailing_exec_states', JSON.stringify(next)); } catch (e) {}
      return next;
    });
    syncTrailingExecToSheet(symbol, tier, executed, waveStartDate);
    setToast(
      tier === 'RESET'
        ? `已重置 ${symbol} 鎖利執行標記`
        : `${symbol} ${tier === 'TIER1' ? '第一層鎖利(+20%)' : '第二層鎖利(+35%)'} 已標記為：${executed ? '已執行' : '未執行'}`
    );
  }, [syncTrailingExecToSheet]);
  
    useEffect(() => {
    if (!macroData) return;
    const evalRes = evaluateMacroRegimeFilters(macroData, yieldRocPaused);
    if (macroData?.us10Y?.roc5dBps !== undefined && macroData?.us10Y?.roc5dBps !== null) {
      if (evalRes.isYieldRocPaused !== yieldRocPaused) {
        persistYieldRocState(evalRes.isYieldRocPaused);
      }
    }
    const tiltEval = evaluateMacroTiltHysteresis(macroData, evalRes, vixTiltActive, bearSteepTiltActive);
    if (macroData?.vix?.value != null && tiltEval.vixTiltActive !== vixTiltActive) {
      persistVixTiltState(tiltEval.vixTiltActive);
    }
    if (macroData?.us10Y?.value != null && tiltEval.bearSteepTiltActive !== bearSteepTiltActive) {
      persistBearSteepTiltState(tiltEval.bearSteepTiltActive);
    }
  }, [macroData, yieldRocPaused, vixTiltActive, bearSteepTiltActive, persistYieldRocState, persistVixTiltState, persistBearSteepTiltState]);

  const addLog = useCallback((level = 'info', tag = 'SYSTEM', msg = '') => {
    const timeStr = new Intl.DateTimeFormat('zh-TW', {
      timeZone: 'Asia/Taipei', hour12: false,
      hour: '2-digit', minute: '2-digit', second: '2-digit'
    }).format(new Date());
    const formatted = tag ? `[${tag}] ${String(msg)}` : String(msg);
    setAppLogs(prev => [...prev, { time: timeStr, level, msg: formatted }].slice(-300));
  }, []);

  useEffect(() => {
    const originalLog = console.log; const originalWarn = console.warn; const originalError = console.error;
    const handleLog = (level, originalFn, ...args) => {
      const msg = args.map(a => {
        if (a instanceof Error) return a.message;
        if (typeof a === 'object' && a !== null) { try { return JSON.stringify(a); } catch(e) { return String(a); } }
        return String(a);
      }).join(' ');
      if (level === 'warn' && msg.includes('of chart should be greater than 0')) return;
      originalFn(...args);
      const timeStr = new Intl.DateTimeFormat('zh-TW', {
        timeZone: 'Asia/Taipei', hour12: false,
        hour: '2-digit', minute: '2-digit', second: '2-digit'
      }).format(new Date());
      setAppLogs(prev => [...prev, { time: timeStr, level, msg }].slice(-300));
    };
    console.log = (...args) => handleLog('info', originalLog, ...args);
    console.warn = (...args) => handleLog('warn', originalWarn, ...args);
    console.error = (...args) => handleLog('error', originalError, ...args);
    addLog('ok', 'INIT', 'Alpha 投資戰情室 V58.9 系統日誌已啟動');
    return () => { console.log = originalLog; console.warn = originalWarn; console.error = originalError; };
  }, [addLog]);

  useEffect(() => {
    if (logsContainerRef.current) logsContainerRef.current.scrollTop = logsContainerRef.current.scrollHeight;
  }, [appLogs, activeTab]);

  useEffect(() => {
    const loadHolidays = async () => {
      try {
        const res = await fetchOfficialDataWithDegradation('https://openapi.twse.com.tw/v1/holidaySchedule/holidaySchedule');
        if (res && Array.isArray(res)) {
          const apiHols = res.map(item => {
            const dStr = item.Date || item.date || '';
            const parts = dStr.split('/');
            if (parts.length === 3) return `${parseInt(parts[0]) + 1911}${parts[1].padStart(2, '0')}${parts[2].padStart(2, '0')}`;
            return dStr.replace(/\//g, '');
          });
          setTwseHolidays(prev => {
            const newHols = [...new Set([...prev, ...apiHols])];
            evaluateLastTradingDay(newHols);
            return newHols;
          });
        }
      } catch(e) {}
    };

    const evaluateLastTradingDay = (hols) => {
      const logicalToday = getLogicalTradingDate(hols, false);
      const todayStr = logicalToday.replace(/-/g, '');
      const [y, m] = logicalToday.split('-');
      let dt = new Date(parseInt(y), parseInt(m), 0); 
      let foundDateStr = '';
      while (true) {
        const day = dt.getDay(); 
        const dateStr = `${dt.getFullYear()}${String(dt.getMonth() + 1).padStart(2, '0')}${String(dt.getDate()).padStart(2, '0')}`;
        if (day === 0 || day === 6 || hols.includes(dateStr)) { dt.setDate(dt.getDate() - 1); } else { foundDateStr = dateStr; break; }
      }
      setIsLastTradingDay(foundDateStr === todayStr);
    };

    loadHolidays();
    evaluateLastTradingDay(['20240228', '20250228', '20260227', '20260403', '20260406', '20260501', '20261231']);
  }, []);

  const ledgerResult = useMemo(
    () => computePortfolioLedger(rawData, realTimePrices, etfExtraData, feeDiscount),
    [rawData, realTimePrices, etfExtraData, feeDiscount]
  );

  const aggregatedHoldings = useMemo(() => ledgerResult.activeHoldings, [ledgerResult]);
  const clearedHoldings = useMemo(() => ledgerResult.clearedHoldings, [ledgerResult]);

  // V58.8：雙視角 KPI 統計（總資產含現金定存；投入成本、未實現損益與主 ROI 排除現金定存，並保留含現金對照指標）
  const summary = useMemo(() => {
    let investedCost = 0;
    let investedValue = 0;
    let investedPL = 0;
    let cashCost = 0;
    let cashValue = 0;
    let cashFxPL = 0;
    let hasForeignCash = false;

    aggregatedHoldings.forEach(item => {
      const isCash = Boolean(item.isCashDeposit || isCashOrDeposit(item['類別'], item['標的']));
      const cost = Number(item.costBasis) || 0;
      const val = Number(item.marketValue) || 0;
      const pl = Number(item.profitLoss) || 0;
      if (isCash) {
        cashCost += cost;
        cashValue += val;
        cashFxPL += pl;
        if (item.isForeignCash) hasForeignCash = true;
      } else {
        investedCost += cost;
        investedValue += val;
        investedPL += pl;
      }
    });

    const totalCost = investedCost + cashCost;
    const totalValue = investedValue + cashValue;
    const totalPL = investedPL + cashFxPL;
    const investedROI = investedCost > 0 ? investedPL / investedCost : 0;
    const totalROI = totalCost > 0 ? totalPL / totalCost : 0;
    const cashWeightPct = totalValue > 0 ? (cashValue / totalValue) * 100 : 0;

    return {
      totalValue,
      totalCost: investedCost,
      totalPL: investedPL,
      totalROI: investedROI,
      investedCost,
      investedValue,
      investedPL,
      investedROI,
      cashCost,
      cashValue,
      cashFxPL,
      hasForeignCash,
      cashWeightPct,
      totalCostWithCash: totalCost,
      totalPLWithCash: totalPL,
      totalROIWithCash: totalROI,
      totalRealizedPL: ledgerResult.totalRealizedPnlTwd
    };
  }, [aggregatedHoldings, ledgerResult]);

  const allocationData = useMemo(() => {
    const group = {};
    aggregatedHoldings.forEach(item => {
      const cat = item['類別'] || '其他';
      group[cat] = (group[cat] || 0) + item.marketValue;
    });
    const total = Object.values(group).reduce((a, b) => a + b, 0);
    return Object.keys(group).map(key => {
      const pct = total > 0 ? (group[key] / total) : 0;
      return { name: key, value: group[key], percentage: pct, percent: pct };
    });
  }, [aggregatedHoldings]);

  const sortedHoldings = useMemo(() => {
    let sortableItems = [...aggregatedHoldings];
    if (sortConfig.key === 'manual') {
      sortableItems.sort((a, b) => {
        const idxA = customOrder.indexOf(a['標的']); const idxB = customOrder.indexOf(b['標的']);
        return (idxA === -1 ? 9999 : idxA) - (idxB === -1 ? 9999 : idxB);
      });
    } else if (sortConfig.key !== null) {
      sortableItems.sort((a, b) => {
        let aValue = a[sortConfig.key]; let bValue = b[sortConfig.key];
        if (sortConfig.key === '標的') aValue = a['標的']; 
        if (sortConfig.key === '類別') aValue = a['類別'];
        if (['buyPrice', 'currentPrice', 'shares', 'profitLoss', 'roi', 'marketValue', 'costBasis'].includes(sortConfig.key)) {
          const numA = typeof aValue === 'number' ? aValue : (Number(aValue) || 0);
          const numB = typeof bValue === 'number' ? bValue : (Number(bValue) || 0);
          return sortConfig.direction === 'asc' ? numA - numB : numB - numA;
        } else {
          if (aValue === undefined || aValue === null) aValue = ''; if (bValue === undefined || bValue === null) bValue = '';
          if (typeof aValue === 'string' && typeof bValue === 'string') { aValue = aValue.toLowerCase(); bValue = bValue.toLowerCase(); }
          if (aValue < bValue) return sortConfig.direction === 'asc' ? -1 : 1;
          if (aValue > bValue) return sortConfig.direction === 'asc' ? 1 : -1;
          return 0;
        }
      });
    }
    return sortableItems;
  }, [aggregatedHoldings, sortConfig, customOrder]);

  const watchlistHoldings = useMemo(() => {
    const activeSet = new Set(aggregatedHoldings.map(h => String(h['標的']).toUpperCase()));
    return watchlist.map(w => {
      const sym = String(w.symbol || '').trim().toUpperCase();
      const name = w.name || sym;
      const category = w.category || (name.includes('債') ? '債券' : '股票');
      const isUS = isUsAsset(sym);
      const currentPriceRaw = realTimePrices[sym] ?? null;
      const extra = etfExtraData[sym] || {};
      const prevClose = extra.prevClose ?? null;
      const changePct = (currentPriceRaw != null && prevClose != null && prevClose > 0)
        ? ((currentPriceRaw - prevClose) / prevClose)
        : null;
      return {
        標的: sym,
        名稱: name,
        類別: category,
        日期: w.addedAt || '',
        note: w.note || '',
        isUS,
        isTD: false,
        hasPosition: false,
        isWatchlist: true,
        isAlreadyHeld: activeSet.has(sym),
        shares: 0,
        costBasis: 0,
        costBasisRaw: 0,
        buyPrice: 0,
        buyPriceRaw: 0,
        currentPrice: currentPriceRaw || 0,
        currentPriceRaw: currentPriceRaw || 0,
        prevClose,
        changePct,
        marketValue: 0,
        profitLoss: 0,
        roi: 0,
        isRealData: currentPriceRaw != null,
        priceDate: extra.dateStr,
        priceSource: extra.priceSource
      };
    });
  }, [watchlist, aggregatedHoldings, realTimePrices, etfExtraData]);

  const tradableSymbols = useMemo(() => {
    const active = sortedHoldings.filter(h => !isCashOrDeposit(h['類別'], h['標的']));
    const cleared = clearedHoldings.filter(h => !isCashOrDeposit(h['類別'], h['標的']));
    const existingSet = new Set([...active, ...cleared].map(h => String(h['標的']).toUpperCase()));
    const watchOnly = watchlistHoldings.filter(w => !existingSet.has(String(w['標的']).toUpperCase()));
    return [...active, ...cleared, ...watchOnly];
  }, [sortedHoldings, clearedHoldings, watchlistHoldings]);

  const prevSortRef = useRef(sortConfig);
  const prevOrderRef = useRef(customOrder);
  const prevDataHashRef = useRef('');

  useEffect(() => {
    const currentDataHash = tradableSymbols.map(t => t['標的']).join(',');
    const isSymbolValid = tradableSymbols.some(t => t['標的'] === selectedHistorySymbol);

    if (prevSortRef.current !== sortConfig || prevOrderRef.current !== customOrder) {
      if (tradableSymbols.length > 0 && (!selectedHistorySymbol || !isSymbolValid)) {
        setSelectedHistorySymbol(tradableSymbols[0]['標的']);
        setTimeframe('1y_1d'); 
      }
      prevSortRef.current = sortConfig; prevOrderRef.current = customOrder;
    } else if (prevDataHashRef.current !== currentDataHash) {
      if (tradableSymbols.length > 0 && (!selectedHistorySymbol || !isSymbolValid)) {
        setSelectedHistorySymbol(tradableSymbols[0]['標的']);
        setTimeframe('1y_1d'); 
      } else if (tradableSymbols.length === 0) {
        setSelectedHistorySymbol(null);
      }
    }
    prevDataHashRef.current = currentDataHash;
  }, [sortConfig, customOrder, tradableSymbols, selectedHistorySymbol]);

  useEffect(() => {
    setZoom({ endIndex: null, count: timeframe === '1y_1d' ? 80 : 120 });
    setHoverIndex(null);
  }, [selectedHistorySymbol, timeframe]);

  const currentChartData = useMemo(() => {
    const baseData = historicalData[`${selectedHistorySymbol}_${timeframe}`];
    if (!baseData || !selectedHistorySymbol) return [];

    let merged = [...baseData];
    const currentPrice = realTimePrices[selectedHistorySymbol];
    const extraData = etfExtraData[selectedHistorySymbol];

    if (currentPrice && merged.length > 0 && timeframe === '1y_1d') {
      const isTwAsset = selectedHistorySymbol?.includes('.TW') || selectedHistorySymbol?.includes('.TWO');
      let latestDateStr = isTwAsset ? getLogicalTradingDate(twseHolidays, false) : getTodayDate(); 

      if (extraData && extraData.dateStr) {
        const dStr = extraData.dateStr.split(' ')[0]; const parts = dStr.split('/'); const today = new Date();
        if (parts.length === 2) {
          latestDateStr = `${today.getFullYear()}-${parts[0].padStart(2, '0')}-${parts[1].padStart(2, '0')}`;
        } else if (parts.length === 3) {
          let year = parseInt(parts[0]); if (year < 1911) year += 1911; 
          latestDateStr = `${year}-${parts[1].padStart(2, '0')}-${parts[2].padStart(2, '0')}`;
        }
      }

      const [y, m, d] = latestDateStr.split('-');
      let patchDateObj = new Date(parseInt(y), parseInt(m) - 1, parseInt(d));
      while (true) {
        const dayOfWeek = patchDateObj.getDay();
        const isWeekend = dayOfWeek === 0 || dayOfWeek === 6;
        const formattedDateStr = `${patchDateObj.getFullYear()}${String(patchDateObj.getMonth() + 1).padStart(2, '0')}${String(patchDateObj.getDate()).padStart(2, '0')}`;
        const isHoliday = isTwAsset && twseHolidays.includes(formattedDateStr);
        if (isWeekend || isHoliday) { patchDateObj.setDate(patchDateObj.getDate() - 1); } else { break; }
      }

      const formatY = patchDateObj.getFullYear(); const formatM = String(patchDateObj.getMonth() + 1).padStart(2, '0'); const formatD = String(patchDateObj.getDate()).padStart(2, '0');
      latestDateStr = `${formatY}-${formatM}-${formatD}`;

      const lastPoint = merged[merged.length - 1];
      if (lastPoint.date < latestDateStr) { 
        merged.push({ ...lastPoint, date: latestDateStr, close: currentPrice, open: currentPrice, high: currentPrice, low: currentPrice, volume: 0, isPatched: true, ts: patchDateObj.getTime() });
      } else if (lastPoint.date === latestDateStr && !lastPoint.isManual) { 
        merged[merged.length - 1] = { ...lastPoint, close: currentPrice, high: Math.max(lastPoint.high ?? currentPrice, currentPrice), low: Math.min(lastPoint.low ?? currentPrice, currentPrice) }; 
      }
    }

    const buys = ledgerResult.ledgerMap[selectedHistorySymbol]?.transactions || [];
    buys.forEach(buy => {
      const rawDate = (buy['日期'] || '').toString().trim().replace(/\//g, '-');
      let closestIdx = merged.findIndex(pt => pt.date === rawDate);
      if (closestIdx === -1) {
        const buyDateTs = new Date(rawDate).getTime();
        if (!isNaN(buyDateTs)) {
          let minDiff = Infinity;
          merged.forEach((pt, i) => { const diff = Math.abs(buyDateTs - new Date(pt.date).getTime()); if (diff < minDiff && diff < 604800000) { minDiff = diff; closestIdx = i; } });
        }
      }
      if (closestIdx !== -1) { merged[closestIdx] = { ...merged[closestIdx], buyPricePoint: buy['價格'], buyAction: buy }; }
    });
    return merged;
  }, [historicalData, selectedHistorySymbol, timeframe, ledgerResult, realTimePrices, etfExtraData, twseHolidays]);

  const handleWheel = (e) => {
    if (!currentChartData.length || isUiLocked) return;
    setZoom(prev => {
      const delta = e.deltaY > 0 ? 5 : -5;
      const newCount = Math.max(20, Math.min(currentChartData.length, prev.count + delta));
      return { ...prev, count: newCount };
    });
    setHoverIndex(null); 
  };

  const handleMouseDown = (e) => { if(!isUiLocked) { setIsDragging(true); setStartX(e.clientX); } };
  const handleMouseUp = () => setIsDragging(false);
  const handleMouseLeave = () => { setIsDragging(false); setHoverIndex(null); }; 

  const handleMouseMove = (e) => {
    if (!currentChartData.length || isUiLocked) return;
    if (isDragging) {
      const deltaX = e.clientX - startX;
      if (Math.abs(deltaX) > 8) {
        setZoom(prev => {
          const shift = deltaX > 0 ? -1 : 1; 
          let currentEnd = prev.endIndex === null ? currentChartData.length : prev.endIndex;
          let newEnd = Math.max(prev.count, Math.min(currentChartData.length, currentEnd + shift));
          return { ...prev, endIndex: newEnd };
        });
        setStartX(e.clientX);
      }
      setHoverIndex(null); 
    } else {
      const rect = e.currentTarget.getBoundingClientRect();
      const x = e.clientX - rect.left;
      const endIdx = zoom.endIndex === null ? currentChartData.length : zoom.endIndex;
      const startIdx = Math.max(0, endIdx - zoom.count);
      const displayedCount = endIdx - startIdx;
      const spacing = rect.width / displayedCount;
      let idx = Math.floor(x / spacing);
      idx = Math.max(0, Math.min(displayedCount - 1, idx));
      setHoverIndex(idx); 
    }
  };

  const updateHoverIndexFromTouch = useCallback((touch) => {
    if (!svgRef.current || !currentChartData.length) return;
    const rect = svgRef.current.getBoundingClientRect();
    const x = touch.clientX - rect.left;
    const endIdx = zoom.endIndex === null ? currentChartData.length : zoom.endIndex;
    const startIdx = Math.max(0, endIdx - zoom.count);
    const displayedCount = endIdx - startIdx;
    const spacing = rect.width / displayedCount;
    let idx = Math.floor(x / spacing);
    idx = Math.max(0, Math.min(displayedCount - 1, idx));
    setHoverIndex(idx);
  }, [currentChartData, zoom]);

  const handleTouchStart = (e) => {
    if (isUiLocked) return;
    if (e.touches.length === 2) {
      const dist = Math.hypot(e.touches[0].clientX - e.touches[1].clientX, e.touches[0].clientY - e.touches[1].clientY);
      touchRef.current = { startX: 0, startDist: dist, isPinching: true, isPanning: false };
    } else if (e.touches.length === 1) {
      touchRef.current = { startX: e.touches[0].clientX, startDist: 0, isPinching: false, isPanning: true };
      updateHoverIndexFromTouch(e.touches[0]);
    }
  };

  const handleTouchMove = (e) => {
    if (!currentChartData.length || isUiLocked) return;
    if (touchRef.current.isPinching && e.touches.length === 2) {
      const dist = Math.hypot(e.touches[0].clientX - e.touches[1].clientX, e.touches[0].clientY - e.touches[1].clientY);
      const deltaDist = touchRef.current.startDist - dist;
      if (Math.abs(deltaDist) > 5) {
        setZoom(prev => {
          const shift = deltaDist > 0 ? 4 : -4;
          const newCount = Math.max(20, Math.min(currentChartData.length, prev.count + shift));
          return { ...prev, count: newCount };
        });
        touchRef.current.startDist = dist;
        setHoverIndex(null);
      }
    } else if (touchRef.current.isPanning && e.touches.length === 1) {
      const deltaX = e.touches[0].clientX - touchRef.current.startX;
      if (Math.abs(deltaX) > 8) {
        setZoom(prev => {
          const shift = deltaX > 0 ? -2 : 2;
          let currentEnd = prev.endIndex === null ? currentChartData.length : prev.endIndex;
          let newEnd = Math.max(prev.count, Math.min(currentChartData.length, currentEnd + shift));
          return { ...prev, endIndex: newEnd };
        });
        touchRef.current.startX = e.touches[0].clientX;
        setHoverIndex(null);
      } else {
        updateHoverIndexFromTouch(e.touches[0]);
      }
    }
  };

  const handleTouchEnd = () => {
    touchRef.current = { startX: 0, startDist: 0, isPinching: false, isPanning: false };
  };

  useEffect(() => {
    const svgEl = svgRef.current;
    if (svgEl) {
      const preventScroll = (e) => e.preventDefault();
      svgEl.addEventListener('wheel', preventScroll, { passive: false });
      return () => svgEl.removeEventListener('wheel', preventScroll);
    }
  }, [currentChartData, activeTab]);

  const syncReportToSheet = async (symbol, name, signal, summaryText, detailText) => {
    const nowStr = new Intl.DateTimeFormat('sv-SE', {
      timeZone: 'Asia/Taipei',
      year: 'numeric', month: '2-digit', day: '2-digit',
      hour: '2-digit', minute: '2-digit', second: '2-digit'
    }).format(new Date());

    const pureCode = getPureCode(symbol);
    const updatedReport = { time: nowStr, signal, summary: summaryText, detail: detailText };
    setCloudReports(prev => {
      const next = { ...prev, [symbol]: updatedReport, ...(pureCode ? { [pureCode]: updatedReport } : {}) };
      cloudReportsRef.current = next;
      localStorage.setItem('alpha_synced_cloud_reports', JSON.stringify(next));
      return next;
    });
    setCloudReportTime(nowStr);

    if (!gasWebAppUrl || !gasWebAppUrl.trim()) {
      setToast(`✅ ${symbol} 分析已儲存供下次使用 (若需寫回雲端表單請於設定填入 GAS 網址)`);
      return;
    }

    setIsSyncingCloud(true);
    try {
      const targetUrl = gasWebAppUrl.trim();
      const formData = new URLSearchParams();
      formData.append('action', 'SAVE_REPORT');
      formData.append('time', nowStr);
      formData.append('symbol', symbol);
      formData.append('name', name || symbol);
      formData.append('signal', signal || 'HOLD');
      formData.append('summary', summaryText || '');
      formData.append('detail', detailText || '');

      const res = await fetch(targetUrl, { method: 'POST', body: formData });
      const resData = await res.json();
      if (resData.status === 'success') {
        setToast(`☁️ ${symbol} AI 分析報告已成功推播至雲端表單！`);
      } else {
        throw new Error(resData.message || '寫入失敗');
      }
    } catch (e) {
      console.warn(`[Cloud Sync] 最終同步失敗:`, e.message);
      setToast(`⚠️ 已儲存本地快取，但推播失敗: ${e.message}`);
    } finally {
      setIsSyncingCloud(false);
    }
  };

  const syncAutoSettingToSheet = async (symbol, autoAnalyze) => {
    if (!gasWebAppUrl || !gasWebAppUrl.trim()) return;
    try {
      const targetUrl = gasWebAppUrl.trim();
      const params = new URLSearchParams({ action: 'UPDATE_AUTO_SETTING', symbol, autoAnalyze: String(autoAnalyze) });
      await fetch(targetUrl + (targetUrl.includes('?') ? '&' : '?') + params.toString(), { method: 'GET', credentials: 'omit', cache: 'no-store' });
    } catch (e) {}
  };

  const syncProfileSettingToSheet = async (symbol, profileId, type) => {
    if (!gasWebAppUrl || !gasWebAppUrl.trim()) return;
    try {
      const targetUrl = gasWebAppUrl.trim();
      const params = new URLSearchParams({ action: 'UPDATE_PROFILE_SETTING', symbol, profile: profileId, type });
      await fetch(targetUrl + (targetUrl.includes('?') ? '&' : '?') + params.toString(), { method: 'GET', credentials: 'omit', cache: 'no-store' });
    } catch (e) {}
  };

  const syncResetPendingBuyToSheet = async (symbol) => {
    if (!gasWebAppUrl || !gasWebAppUrl.trim()) return;
    try {
      const targetUrl = gasWebAppUrl.trim();
      const params = new URLSearchParams({ action: 'RESET_PENDING_BUY', symbol });
      await fetch(targetUrl + (targetUrl.includes('?') ? '&' : '?') + params.toString(), { method: 'GET', credentials: 'omit', cache: 'no-store' });
    } catch (e) {}
  };
  
  const syncFullSettingToSheet = async (symbol, cfg) => {
    if (!gasWebAppUrl || !gasWebAppUrl.trim() || !symbol) return;
    try {
      const targetUrl = gasWebAppUrl.trim();
      const params = new URLSearchParams({
        action: 'UPDATE_SYMBOL_SETTING',
        symbol,
        type: cfg.type || 'CORE',
        isDCA: String(Boolean(cfg.isDCA)),
        addon: cfg.addon || 'PYRAMID',
        addon2: cfg.addon2 || 'NONE',
        autoAnalyze: String(cfg.autoAnalyze !== false),
        profile: cfg.profile || ''
      });
      await fetch(targetUrl + (targetUrl.includes('?') ? '&' : '?') + params.toString(), { method: 'GET', credentials: 'omit', cache: 'no-store' });
    } catch (e) {}
  };

  const syncAddWatchlistToSheet = async (item, settingEntry) => {
    if (!gasWebAppUrl || !gasWebAppUrl.trim()) return;
    try {
      const targetUrl = gasWebAppUrl.trim();
      const params = new URLSearchParams({
        action: 'ADD_WATCHLIST',
        symbol: item.symbol,
        name: item.name || item.symbol,
        category: item.category || '股票',
        note: item.note || '',
        profile: settingEntry.profile || 'MARKET_CORE',
        isDCA: String(Boolean(settingEntry.isDCA)),
        addon: settingEntry.addon || 'PYRAMID',
        addon2: settingEntry.addon2 || 'NONE',
        autoAnalyze: String(settingEntry.autoAnalyze !== false)
      });
      await fetch(targetUrl + (targetUrl.includes('?') ? '&' : '?') + params.toString(), { method: 'GET', credentials: 'omit', cache: 'no-store' });
    } catch (e) {}
  };

  const syncRemoveWatchlistToSheet = async (symbol) => {
    if (!gasWebAppUrl || !gasWebAppUrl.trim()) return;
    try {
      const targetUrl = gasWebAppUrl.trim();
      const params = new URLSearchParams({ action: 'REMOVE_WATCHLIST', symbol });
      await fetch(targetUrl + (targetUrl.includes('?') ? '&' : '?') + params.toString(), { method: 'GET', credentials: 'omit', cache: 'no-store' });
    } catch (e) {}
  };

  const handleAddWatchlistItem = () => {
    const sym = String(newWatchSymbol || '').trim().toUpperCase();
    if (!sym) {
      setToast('請輸入觀察標的代號（例如：2330.TW、0050.TW、NVDA）');
      return;
    }
    if (isCashOrDeposit(newWatchCategory, sym)) {
      setToast('觀察名單僅支援股票、ETF 與債券標的');
      return;
    }
    if (watchlistRef.current.some(w => String(w.symbol).toUpperCase() === sym)) {
      setToast(`${sym} 已在觀察名單中`);
      return;
    }
    const name = String(newWatchName || '').trim() || sym;
    const category = newWatchCategory || (name.includes('債') ? '債券' : '股票');
    const normProf = normalizeStrategyProfile(newWatchProfile) || getDefaultStrategyProfile(sym, name, category, 'CORE');
    const resolvedType = STRATEGY_PROFILES[normProf]?.type || 'CORE';
    const nowStr = new Intl.DateTimeFormat('sv-SE', {
      timeZone: 'Asia/Taipei', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit'
    }).format(new Date());

    const newItem = { symbol: sym, name, category, addedAt: nowStr, note: '' };
    const nextList = [...watchlistRef.current, newItem];
    watchlistRef.current = nextList;
    setWatchlist(nextList);
    try { localStorage.setItem('alpha_watchlist', JSON.stringify(nextList)); } catch (e) {}

    const defaultSetting = investmentSettings[sym] || {
      type: resolvedType,
      profile: normProf,
      isDCA: false,
      addon: 'PYRAMID',
      addon2: 'NONE',
      autoAnalyze: true
    };
    const nextSettingEntry = { ...defaultSetting, profile: normProf, type: resolvedType };
    const nextSettings = { ...investmentSettings, [sym]: nextSettingEntry };
    setInvestmentSettings(nextSettings);
    try { localStorage.setItem('investment_settings', JSON.stringify(nextSettings)); } catch (e) {}

    const nextClass = { ...assetClassifications, [sym]: resolvedType };
    setAssetClassifications(nextClass);
    try { localStorage.setItem('investment_asset_classifications', JSON.stringify(nextClass)); } catch (e) {}

    syncAddWatchlistToSheet(newItem, nextSettingEntry);
    setNewWatchSymbol('');
    setNewWatchName('');
    setToast(`✅ 已加入觀察名單：${sym} (${name})，正在抓取即時報價並同步至雲端...`);
    fetchRealTimePrices(rawDataRef.current.length > 0 ? rawDataRef.current : rawData, false, nextList);
  };

  const handleRemoveWatchlistItem = (symbol) => {
    const symUpper = String(symbol || '').trim().toUpperCase();
    const nextList = watchlistRef.current.filter(w => String(w.symbol).toUpperCase() !== symUpper);
    watchlistRef.current = nextList;
    setWatchlist(nextList);
    try { localStorage.setItem('alpha_watchlist', JSON.stringify(nextList)); } catch (e) {}
    syncRemoveWatchlistToSheet(symUpper);
    setToast(`已從觀察名單移除：${symUpper}`);
  };
  const openTradeModal = useCallback((prefill = null) => {
    setTradeModalPrefill(prefill ? { ...prefill } : null);
    setIsTradeModalOpen(true);
  }, []);

  const handleRecordTrade = async (tradePayload) => {
    const targetUrl = (gasWebAppUrl || '').trim();
    if (!targetUrl) {
      setToast('⚠️ 請先至「設定」填入 Google Apps Script 網址才能寫回試算表');
      return { ok: false, message: '尚未設定 GAS 網址' };
    }
    setIsSubmittingTrade(true);
    try {
      const formData = new URLSearchParams();
      formData.append('action', 'ADD_TRADE');
      formData.append('date', tradePayload.date);
      formData.append('symbol', tradePayload.symbol);
      formData.append('name', tradePayload.name);
      formData.append('category', tradePayload.category);
      formData.append('direction', tradePayload.direction);
      formData.append('price', String(tradePayload.price));
      formData.append('shares', String(tradePayload.shares));
      formData.append('strategy', tradePayload.strategy);
      formData.append('amount', String(tradePayload.amount));
      formData.append('autoAnalyze', tradePayload.autoAnalyze ? 'ON' : 'OFF');
      if (tradePayload.profile) formData.append('profile', tradePayload.profile);
	  if (tradePayload.note) formData.append('note', tradePayload.note);

      const res = await fetch(targetUrl, { method: 'POST', body: formData });
      const resData = await res.json();
      if (!resData || resData.status !== 'success') {
        throw new Error(resData?.message || '試算表寫入失敗');
      }

      const newRow = resData.trade || {
        日期: tradePayload.date,
        標的: tradePayload.symbol,
        名稱: tradePayload.name,
        類別: tradePayload.category,
        方向: tradePayload.direction,
        價格: tradePayload.price,
        股數: tradePayload.shares,
        策略: tradePayload.strategy,
        金額: tradePayload.amount,
        Note: tradePayload.note || '',
        自動分析: tradePayload.autoAnalyze ? 'ON' : 'OFF'
      };

      const nextRawData = [...(rawDataRef.current.length > 0 ? rawDataRef.current : rawData), newRow];
      const isCash = isCashOrDeposit(newRow['類別'], newRow['標的']);

      if (!isCash && !investmentSettings[newRow['標的']]) {
        const normProf = normalizeStrategyProfile(tradePayload.profile) || getDefaultStrategyProfile(newRow['標的'], newRow['名稱'], newRow['類別'], 'CORE');
        const resolvedType = STRATEGY_PROFILES[normProf]?.type || 'CORE';
        const newEntry = {
          type: resolvedType,
          profile: normProf,
          isDCA: false,
          addon: 'PYRAMID',
          addon2: 'NONE',
          autoAnalyze: tradePayload.autoAnalyze !== false
        };
        setInvestmentSettings(prev => {
          const next = { ...prev, [newRow['標的']]: newEntry };
          try { localStorage.setItem('investment_settings', JSON.stringify(next)); } catch (e) {}
          return next;
        });
        setAssetClassifications(prev => {
          const next = { ...prev, [newRow['標的']]: resolvedType };
          try { localStorage.setItem('investment_asset_classifications', JSON.stringify(next)); } catch (e) {}
          return next;
        });
      }

      processData(nextRawData, realTimePrices, etfExtraData);
      addLog('ok', 'TRADE', `已寫入「my_investments」第 ${resData.rowIndex || '--'} 列：${newRow['日期']} ${newRow['標的']} ${newRow['方向']} ${newRow['股數']}股 @${newRow['價格']} ($${newRow['金額']})${newRow['Note'] ? `｜備註:${newRow['Note']}` : ''}${resData.addedDirectionColumn ? '｜已自動補建「方向 (選填)」欄位' : ''}${resData.addedNoteColumn ? '｜已自動補建「Note」欄位' : ''}`);
      setToast(`✅ 交易已寫入 Google 表單！${newRow['標的']} ${newRow['方向']}`);
      setIsTradeModalOpen(false);
      setTradeModalPrefill(null);

      const cashCurr = isCash ? getCashCurrencyCode(newRow['標的']) : null;
      const fxTicker = (cashCurr && cashCurr !== 'TWD') ? (cashCurr === 'USD' ? 'TWD=X' : `${cashCurr}TWD=X`) : null;
      const needsPrice = (!isCash && realTimePrices[newRow['標的']] == null) || (fxTicker && realTimePrices[fxTicker] == null);
      if (needsPrice && fetchRealTimePricesRef.current) {
        fetchRealTimePricesRef.current(nextRawData, false);
      }
      return { ok: true };
    } catch (err) {
      addLog('error', 'TRADE', `新增交易失敗：${err.message}`);
      setToast(`❌ 寫入失敗：${err.message}`);
      return { ok: false, message: err.message };
    } finally {
      setIsSubmittingTrade(false);
    }
  };
  const parseAndStoreCloudRows = useCallback((rows, sourceLabel = 'Google表單') => {
    if (!Array.isArray(rows) || rows.length === 0) return 0;

    let timeIdx = 0, symIdx = 1, nameIdx = 2, sigIdx = 3, sumIdx = 4, detIdx = 5;
    let startRow = 0;

    const firstRow = rows[0].map(c => String(c || '').trim());
    if (firstRow.some(col => col.includes('標的') || col.includes('時間') || col.includes('燈號') || col.includes('簡評') || col.includes('Summary'))) {
      startRow = 1;
      firstRow.forEach((col, idx) => {
        if (col.includes('時間') || col.toLowerCase().includes('time')) timeIdx = idx;
        else if (col.includes('標的') || col.includes('代號') || col.toLowerCase().includes('symbol')) symIdx = idx;
        else if (col.includes('名稱') || col.toLowerCase().includes('name')) nameIdx = idx;
        else if (col.includes('燈號') || col.includes('訊號') || col.toLowerCase().includes('signal')) sigIdx = idx;
        else if (col.includes('簡評') || col.toLowerCase().includes('summary')) sumIdx = idx;
        else if (col.includes('詳細') || col.includes('報告') || col.toLowerCase().includes('detail')) detIdx = idx;
      });
    }

    const reports = {};
    let count = 0;

    for (let i = startRow; i < rows.length; i++) {
      const row = rows[i];
      if (!Array.isArray(row) || row.length < 2) continue;
      const rawSym = String(row[symIdx] || '').trim();
      if (!rawSym || rawSym === '標的') continue;

      const timeStr = formatReportTimeTaipei(row[timeIdx]);
      const rawSig = String(row[sigIdx] || 'HOLD').trim().toUpperCase();
      const validSignals = ['ADD_ALL', 'ADD_BASIC', 'ADD_BONUS', 'SELL_ALL', 'REDUCE', 'HOLD'];
      const signal = validSignals.find(s => rawSig.includes(s)) || 'HOLD';
      const summary = String(row[sumIdx] || '').trim();
      const detail = String(row[detIdx] || '').trim();

      if (!summary && !detail) continue;

      const pureCode = getPureCode(rawSym);
      const entry = { time: timeStr, signal, summary, detail };

      const existing = reports[rawSym];
      if (!existing || (timeStr && existing.time && timeStr > existing.time)) {
        reports[rawSym] = entry;
        if (pureCode) reports[pureCode] = entry;
        count++;
      }
    }

    if (count > 0) {
      const localSynced = JSON.parse(localStorage.getItem('alpha_synced_cloud_reports') || '{}');
      const mergedReports = { ...localSynced, ...reports };
      cloudReportsRef.current = mergedReports;
      setCloudReports(mergedReports);
      setAiSignals(prev => {
        const next = { ...prev };
        Object.keys(mergedReports).forEach(sym => {
          if (mergedReports[sym]?.signal) next[sym] = mergedReports[sym].signal;
        });
        return next;
      });
	  addLog('ok', 'CLOUD', `成功載入 ${count} 筆雲端分析報告（來源：${sourceLabel}）`);
    }
    return count;
  }, []);

  const fetchCloudReports = useCallback(async (primaryUrl, customReportUrl = '', customGasUrl = '') => {
    const targetGasUrl = (customGasUrl || gasWebAppUrl || localStorage.getItem('gas_webapp_url') || '').trim();
    const targetReportUrl = (customReportUrl || reportSheetUrl || localStorage.getItem('investment_report_sheet_url') || '').trim();
    const targetPrimaryUrl = (primaryUrl || sheetUrl || localStorage.getItem('investment_sheet_url') || '').trim();

    if (targetGasUrl) {
      try {
        const gasFetchUrl = targetGasUrl + (targetGasUrl.includes('?') ? '&' : '?') + `action=GET_REPORTS&_t=${Date.now()}`;
        const res = await fetch(gasFetchUrl, { method: 'GET', credentials: 'omit', cache: 'no-store' });
        if (res.ok) {
          const json = await res.json();
          if (json && json.status === 'success') {
			addLog('info', 'GAS', `GET_REPORTS 成功：報告 ${Array.isArray(json.rows) ? Math.max(0, json.rows.length - 1) : 0} 筆、設定 ${Object.keys(json.settings || {}).length} 檔、觀察名單 ${Array.isArray(json.watchlist) ? json.watchlist.length : 0} 檔`);
            if (json.settings) {
              setInvestmentSettings(prev => {
                const updated = { ...prev };
                Object.keys(json.settings).forEach(sym => {
                  const incoming = { ...json.settings[sym] };
                  const normProf = normalizeStrategyProfile(incoming.profile);
                  if (normProf) {
                    incoming.profile = normProf;
                    incoming.type = STRATEGY_PROFILES[normProf].type;
                  }
                  updated[sym] = { ...(updated[sym] || { type: 'CORE', isDCA: false, addon: 'PYRAMID', addon2: 'NONE' }), ...incoming };
                });
                localStorage.setItem('investment_settings', JSON.stringify(updated));
                setAssetClassifications(prevClass => {
                  const newClass = { ...prevClass };
                  Object.keys(updated).forEach(sym => { newClass[sym] = updated[sym].type || 'CORE'; });
                  localStorage.setItem('investment_asset_classifications', JSON.stringify(newClass));
                  return newClass;
                });
                return updated;
              });
            }
            if (json.rightSideResets && typeof json.rightSideResets === 'object') {
              setRightSideStates(prev => {
                const next = { ...prev };
                Object.keys(json.rightSideResets).forEach(sym => {
                  next[sym] = { ...(next[sym] || {}), pendingBuy: false, lastResetDate: json.rightSideResets[sym] };
                });
                try { localStorage.setItem('alpha_right_side_states', JSON.stringify(next)); } catch (e) {}
                return next;
              });
            }
			if (json.trailingExecMap && typeof json.trailingExecMap === 'object') {
              setTrailingExecStates(prev => {
                const next = { ...prev, ...json.trailingExecMap };
                try { localStorage.setItem('alpha_trailing_exec_states', JSON.stringify(next)); } catch (e) {}
                return next;
              });
            }
			if (Array.isArray(json.watchlist)) {
              const prevSymSet = new Set(watchlistRef.current.map(w => String(w.symbol || '').toUpperCase()));
              const hasNewWatchSymbols = json.watchlist.some(w => w.symbol && !prevSymSet.has(String(w.symbol).toUpperCase()));

              watchlistRef.current = json.watchlist;
              setWatchlist(json.watchlist);
              try { localStorage.setItem('alpha_watchlist', JSON.stringify(json.watchlist)); } catch (e) {}

              if (json.watchlist.length > 0) {
                setInvestmentSettings(prev => {
                  const updated = { ...prev };
                  let changed = false;
                  json.watchlist.forEach(w => {
                    if (w.symbol && !updated[w.symbol]) {
                      const defProf = getDefaultStrategyProfile(w.symbol, w.name, w.category, 'CORE');
                      updated[w.symbol] = {
                        type: STRATEGY_PROFILES[defProf].type,
                        profile: defProf,
                        isDCA: false, addon: 'PYRAMID', addon2: 'NONE', autoAnalyze: true
                      };
                      changed = true;
                    }
                  });
                  if (changed) localStorage.setItem('investment_settings', JSON.stringify(updated));
                  return changed ? updated : prev;
                });

                const cachedPrices = getPriceCache();
                const todayStr = getTodayDate();
                const needsPriceBackfill = json.watchlist.some(w => {
                  const sym = String(w.symbol || '').toUpperCase();
                  const c = cachedPrices[sym];
                  return sym && (!c || c.date !== todayStr || c.price == null);
                });

                if (hasNewWatchSymbols && needsPriceBackfill) {
                  if (rawDataRef.current.length > 0 && fetchRealTimePricesRef.current) {
                    setToast(`☁️ 已同步雲端觀察名單 (${json.watchlist.length} 檔)，自動補抓即時報價中...`);
                    fetchRealTimePricesRef.current(rawDataRef.current, false, json.watchlist);
                  } else {
                    console.log(`[Watchlist] 已同步 ${json.watchlist.length} 檔觀察標的，待帳本載入完成後自動合併抓取即時報價`);
                  }
                }
              }
            }
            if (Array.isArray(json.rows)) {
              const loaded = parseAndStoreCloudRows(json.rows, 'GAS 雲端引擎');
              if (loaded > 0) return;
            }
          }
        }
      } catch (e) {
		  addLog('warn', 'GAS', `GET_REPORTS 讀取失敗，將改用試算表 CSV 備援：${e.message}`);
	  }
    }

    const Papa = await loadPapaParse();
    if (targetReportUrl && !extractSpreadsheetId(targetReportUrl)) {
      try {
        let csvText = null;
        try {
          const r = await fetch(targetReportUrl, { method: 'GET', credentials: 'omit', cache: 'no-store' });
          if (r.ok) csvText = await r.text();
        } catch (e) {}
        if (!csvText || String(csvText).trim().toLowerCase().startsWith('<html')) {
          csvText = await smartFetch(targetReportUrl, 'text', 6000);
        }
        if (csvText && !String(csvText).trim().toLowerCase().startsWith('<html')) {
          Papa.parse(csvText, { header: false, skipEmptyLines: true, complete: (results) => { parseAndStoreCloudRows(results.data, '專屬報告 CSV 連結'); } });
          return;
        }
      } catch (e) {}
    }

    const sheetId = extractSpreadsheetId(targetReportUrl) || extractSpreadsheetId(targetPrimaryUrl);
    if (!sheetId) return;
    const reportUrl = `https://docs.google.com/spreadsheets/d/${sheetId}/gviz/tq?tqx=out:csv&headers=1&sheet=${encodeURIComponent('AI_分析報告')}`;
    try {
      let csvText = null;
      try {
        const res = await fetch(`${reportUrl}&_t=${Date.now()}`, { method: 'GET', credentials: 'omit', cache: 'no-store' });
        if (res.ok) csvText = await res.text();
      } catch (e) {}
      if (!csvText || String(csvText).trim().toLowerCase().startsWith('<html')) {
        csvText = await smartFetch(reportUrl, 'text', 6000);
      }
      if (csvText && !String(csvText).trim().toLowerCase().startsWith('<html')) {
        Papa.parse(csvText, { header: false, skipEmptyLines: true, complete: (results) => { parseAndStoreCloudRows(results.data, 'Google 表單 (gviz)'); } });
      }
    } catch (e) {}
  }, [gasWebAppUrl, reportSheetUrl, sheetUrl, parseAndStoreCloudRows]);

  const formatMacroPromptText = useCallback((m) => {
    if (!m) return '總體經濟數據：暫無最新數據';
    const parts = [];
    if (m.fedRate) parts.push(`Fed基準利率=${m.fedRate.value}% (${m.fedRate.date})`);
    if (m.usCpiYoY) parts.push(`美國CPI年增率=${m.usCpiYoY.value}% (${m.usCpiYoY.date})`);
    if (m.usUnrate) parts.push(`美國失業率=${m.usUnrate.value}% (${m.usUnrate.date})${m.usUnrate.sahmValue != null ? `[薩姆指標=${m.usUnrate.sahmValue}${m.usUnrate.isSahmTriggered ? '/已觸發' : '/未觸發'}]` : ''}`);
    if (m.us10Y) parts.push(`10年期美債殖利率=${m.us10Y.value}%${m.us10Y.roc5dBps != null ? `(近5日ROC=${m.us10Y.roc5dBps >= 0 ? '+' : ''}${m.us10Y.roc5dBps}bps)` : ''}`);
    if (m.spread10Y2Y) parts.push(`美債10Y-2Y利差=${m.spread10Y2Y.value}%${m.spread10Y2Y.delta5dBps != null ? `(近5日變化=${m.spread10Y2Y.delta5dBps >= 0 ? '+' : ''}${m.spread10Y2Y.delta5dBps}bps)` : ''}${m.spread10Y2Y.value < 0 ? ' (殖利率倒掛警戒)' : ''}`);
    if (m.vix) parts.push(`VIX恐慌指數=${m.vix.value}${m.vix.retreatPct != null ? `(距20日高點${m.vix.peak20d}回落${Math.abs(m.vix.retreatPct).toFixed(1)}%)` : ''}`);
    if (m.dxy) parts.push(`美元指數DXY=${m.dxy.value}`);
    if (m.twii) parts.push(`台灣加權指數=${m.twii.value}`);
    return parts.length > 0 ? `【最新全球總體經濟數據 (${m.updatedAt || ''})】：${parts.join('、')}` : '總體經濟數據：暫無最新數據';
  }, []);

// V57.2 三層高可用總經數據抓取 (GAS 雲端 -> AI_總經數據試算表備援 -> 前端 NY Fed / 最優 Proxy 併發補抓)
  const fetchMacroData = useCallback(async (forceRefresh = false, customGasUrl = '') => {
    const today = getTodayDate();
    // 嚴格檢查 4 項 FRED 指標皆齊全 (&&)，避免部分殘缺鎖死當日快取
    const hasCompleteFredData = (d) => !!(d && d.fedRate && d.usCpiYoY && d.usUnrate && d.spread10Y2Y);
    const hasExtendedMetrics = (d) => !!(d && d.us10Y?.roc5dBps !== undefined && d.spread10Y2Y?.delta5dBps !== undefined && d.vix?.below20Streak !== undefined);
    let lastValid = {};
    try { lastValid = JSON.parse(localStorage.getItem('alpha_macro_last_valid') || '{}') || {}; } catch (e) { lastValid = {}; }
    if (forceRefresh) {
      try { localStorage.removeItem('alpha_macro_data_cache'); } catch (e) {}
    } else {
      try {
        const cached = JSON.parse(localStorage.getItem('alpha_macro_data_cache') || 'null');
        if (cached && cached.cacheDate === today && cached.data && hasCompleteFredData(cached.data) && hasExtendedMetrics(cached.data)) {
          setMacroData(cached.data);
          return cached.data;
        }
      } catch (e) {}
    }
    setMacroLoading(true);
    try {
      let gasResult = null;
      let sheetResult = null;
      let dataSource = '前端直抓';
      // 【第 1 層】優先從 GAS 雲端代理抓取（免 CORS，含 12 秒超時防手機卡死）
      const targetGasUrl = (customGasUrl || gasWebAppUrl || localStorage.getItem('gas_webapp_url') || '').trim();
      if (targetGasUrl) {
        try {
          const controller = new AbortController();
          const tid = setTimeout(() => controller.abort(), 12000);
          const gasMacroUrl = targetGasUrl + (targetGasUrl.includes('?') ? '&' : '?') + `action=GET_MACRO${forceRefresh ? '&force=true' : ''}&_t=${Date.now()}`;
          const res = await fetch(gasMacroUrl, { method: 'GET', credentials: 'omit', cache: 'no-store', redirect: 'follow', signal: controller.signal });
          clearTimeout(tid);
          if (res.ok) {
            const json = await res.json();
            if (json && json.status === 'success' && json.macro) {
              gasResult = json.macro;
              dataSource = 'GAS 雲端';
              if (gasResult.isYieldRocPaused !== undefined) {
                persistYieldRocState(Boolean(gasResult.isYieldRocPaused));
              }
              if (gasResult.vixTiltActive !== undefined) {
                persistVixTiltState(Boolean(gasResult.vixTiltActive));
              }
              if (gasResult.bearSteepTiltActive !== undefined) {
                persistBearSteepTiltState(Boolean(gasResult.bearSteepTiltActive));
              }
              if (hasCompleteFredData(gasResult) && hasExtendedMetrics(gasResult)) {
                const enrichedGas = { ...gasResult, _source: dataSource };
                setMacroData(enrichedGas);
				addLog('ok', 'MACRO', `總經數據已更新（來源：${dataSource}，更新時間：${enrichedGas.updatedAt}）`);
                localStorage.setItem('alpha_macro_data_cache', JSON.stringify({ cacheDate: today, data: enrichedGas }));
                localStorage.setItem('alpha_macro_last_valid', JSON.stringify(enrichedGas));
                setMacroLoading(false);
                return enrichedGas;
              }
            }
          }
        } catch (e) {
          console.warn('[Macro] GAS GET_MACRO 逾時或失敗，切換至試算表備援:', e.message);
        }
      }
      // 【第 2 層】Google 試算表「AI_總經數據」分頁備援（手機免設 GAS 也能秒讀）
      if (!hasCompleteFredData(gasResult)) {
        try {
          const savedSheetUrl = (sheetUrl || localStorage.getItem('investment_sheet_url') || '').trim();
          const savedReportUrl = (reportSheetUrl || localStorage.getItem('investment_report_sheet_url') || '').trim();
          const sheetId = extractSpreadsheetId(savedReportUrl) || extractSpreadsheetId(savedSheetUrl);
          if (sheetId) {
            const macroSheetCsvUrl = `https://docs.google.com/spreadsheets/d/${sheetId}/gviz/tq?tqx=out:csv&headers=1&sheet=${encodeURIComponent('AI_總經數據')}&_t=${Date.now()}`;
            let csvText = null;
            try {
              const controller = new AbortController();
              const tid = setTimeout(() => controller.abort(), 7000);
              const r = await fetch(macroSheetCsvUrl, { method: 'GET', credentials: 'omit', cache: 'no-store', signal: controller.signal });
              clearTimeout(tid);
              if (r.ok) csvText = await r.text();
            } catch (e) {}
            if (!csvText || String(csvText).trim().toLowerCase().startsWith('<html')) {
              csvText = await smartFetch(macroSheetCsvUrl, 'text', 6000);
            }
            if (csvText && !String(csvText).trim().toLowerCase().startsWith('<html')) {
              const Papa = await loadPapaParse();
              const parsedCsv = Papa.parse(csvText, { header: true, skipEmptyLines: true });
              const firstRow = parsedCsv?.data?.[0];
              if (firstRow && firstRow['JSON_PAYLOAD']) {
                const payloadObj = JSON.parse(firstRow['JSON_PAYLOAD']);
                if (payloadObj && typeof payloadObj === 'object') {
                  sheetResult = payloadObj;
                  if (dataSource === '前端直抓') dataSource = '試算表快取';
                  if (sheetResult.isYieldRocPaused !== undefined) {
                    persistYieldRocState(Boolean(sheetResult.isYieldRocPaused));
                  }
                  if (sheetResult.vixTiltActive !== undefined) {
                    persistVixTiltState(Boolean(sheetResult.vixTiltActive));
                  }
                  if (sheetResult.bearSteepTiltActive !== undefined) {
                    persistBearSteepTiltState(Boolean(sheetResult.bearSteepTiltActive));
                  }
                }
              }
            }
          }
        } catch (e) {
          console.warn('[Macro] 讀取 AI_總經數據 分頁失敗:', e.message);
        }
      }
      const preMerged = {
        fedRate: gasResult?.fedRate || sheetResult?.fedRate || null,
        usCpiYoY: gasResult?.usCpiYoY || sheetResult?.usCpiYoY || null,
        usUnrate: gasResult?.usUnrate || sheetResult?.usUnrate || null,
        spread10Y2Y: gasResult?.spread10Y2Y || sheetResult?.spread10Y2Y || null,
        us10Y: gasResult?.us10Y || sheetResult?.us10Y || null,
        vix: gasResult?.vix || sheetResult?.vix || null,
        dxy: gasResult?.dxy || sheetResult?.dxy || null,
        twii: gasResult?.twii || sheetResult?.twii || null
      };
      // 【第 3 層】僅針對仍缺失的指標執行前端併發補抓（記憶最優 Proxy ＋ NY Fed EFFR 備援）
      const startYear = new Date().getFullYear() - 2;
      let preferredProxyName = null;
      const fetchNyFedEffr = async () => {
        const effrUrl = 'https://markets.newyorkfed.org/api/rates/unsecured/effr/last/1.json';
        const parseEffr = (json) => {
          const row = json?.refRates?.[0];
          if (!row || row.percentRate == null) return null;
          const val = parseFloat(row.percentRate);
          return !isNaN(val) ? { value: parseFloat(val.toFixed(2)), date: row.effectiveDate || '', source: 'NYFed' } : null;
        };
        try {
          const controller = new AbortController();
          const tid = setTimeout(() => controller.abort(), 4500);
          const res = await fetch(effrUrl, { method: 'GET', credentials: 'omit', cache: 'no-store', signal: controller.signal });
          clearTimeout(tid);
          if (res.ok) {
            const parsed = parseEffr(await res.json());
            if (parsed) return parsed;
          }
        } catch (e) {}
        try {
          const proxied = await smartFetch(effrUrl, 'json', 5500);
          return parseEffr(proxied);
        } catch (e) { return null; }
      };
      const fetchFred = async (seriesId, mode = 'latest') => {
        const cleanFredUrl = `https://fred.stlouisfed.org/graph/fredgraph.csv?id=${encodeURIComponent(seriesId)}&cosd=${startYear}-01-01`;
        const encoded = encodeURIComponent(cleanFredUrl);
        const cb = Date.now();
        let proxyList = [
          { name: 'allorigins-raw', url: `https://api.allorigins.win/raw?url=${encoded}&disableCache=true&_cb=${cb}`, type: 'raw' },
          { name: 'codetabs', url: `https://api.codetabs.com/v1/proxy?quest=${encoded}&_cb=${cb}`, type: 'raw' },
          { name: 'allorigins-get', url: `https://api.allorigins.win/get?url=${encoded}&disableCache=true&_cb=${cb}`, type: 'wrapper' },
          { name: 'corsproxy.io', url: `https://corsproxy.io/?url=${encoded}`, type: 'raw' },
          { name: 'cors.lol', url: `https://api.cors.lol/?url=${encoded}`, type: 'raw' }
        ];
        try {
          const customProxy = localStorage.getItem('custom_proxy_url');
          if (customProxy && customProxy.trim() !== '') {
            const pUrl = customProxy.trim();
            const finalUrl = pUrl.includes('?') ? (pUrl.endsWith('=') ? pUrl + encoded : pUrl + '&url=' + encoded) : pUrl + '?url=' + encoded;
            proxyList.unshift({ name: '自訂 Proxy', url: finalUrl, type: 'raw' });
          }
        } catch (e) {}
        if (preferredProxyName) {
          const idx = proxyList.findIndex(p => p.name === preferredProxyName);
          if (idx > 0) {
            const [best] = proxyList.splice(idx, 1);
            proxyList.unshift(best);
          }
        }
        const parseFredCsv = (rawText) => {
          if (!rawText || typeof rawText !== 'string') return null;
          const trimmed = rawText.trim();
          if (!trimmed || trimmed.startsWith('<')) return null;
          const lines = trimmed.split(/\r?\n/);
          if (lines.length < 2) return null;
          const valid = [];
          for (let i = 1; i < lines.length; i++) {
            const parts = lines[i].split(',');
            if (parts.length >= 2) {
              const rawVal = parts[1].trim();
              if (rawVal === '' || rawVal === '.') continue;
              const val = parseFloat(rawVal);
              if (!isNaN(val)) valid.push({ date: parts[0].trim(), value: val });
            }
          }
          if (valid.length === 0) return null;
          const latest = valid[valid.length - 1];
          if (mode === 'yoy' && valid.length >= 13) {
            const prevYear = valid[valid.length - 13];
            const yoy = ((latest.value - prevYear.value) / prevYear.value) * 100;
            return { value: parseFloat(yoy.toFixed(2)), date: latest.date };
          }
          if (mode === 'spread') {
            const idx5 = Math.max(0, valid.length - 6);
            const prev5 = valid[idx5];
            const delta5dBps = parseFloat(((latest.value - prev5.value) * 100).toFixed(1));
            return { value: parseFloat(latest.value.toFixed(2)), date: latest.date, prev5dValue: parseFloat(prev5.value.toFixed(2)), delta5dBps };
          }
          if (mode === 'unrate') {
            let sahmValue = null;
            let isSahmTriggered = false;
            if (valid.length >= 15) {
              const avg3 = (idx) => (valid[idx].value + valid[idx - 1].value + valid[idx - 2].value) / 3;
              const cur3m = avg3(valid.length - 1);
              let minPrior12 = Infinity;
              for (let j = valid.length - 2; j >= Math.max(2, valid.length - 13); j--) {
                const a = avg3(j);
                if (a < minPrior12) minPrior12 = a;
              }
              if (minPrior12 < Infinity) {
                sahmValue = parseFloat((cur3m - minPrior12).toFixed(2));
                isSahmTriggered = sahmValue >= 0.50;
              }
            }
            return { value: parseFloat(latest.value.toFixed(2)), date: latest.date, sahmValue, isSahmTriggered };
          }
          return { value: parseFloat(latest.value.toFixed(2)), date: latest.date };
        };
        for (const proxy of proxyList) {
          try {
            const controller = new AbortController();
            const tid = setTimeout(() => controller.abort(), 5000);
            const res = await fetch(proxy.url, { method: 'GET', credentials: 'omit', cache: 'no-store', signal: controller.signal });
            const text = await res.text();
            clearTimeout(tid);
            if (!res.ok) continue;
            let csvText = text;
            if (proxy.type === 'wrapper') {
              const wrapper = JSON.parse(text);
              if (wrapper.status && wrapper.status.http_code >= 400) continue;
              csvText = wrapper.contents || '';
            }
            const parsed = parseFredCsv(csvText);
            if (parsed) {
              preferredProxyName = proxy.name;
              return parsed;
            }
          } catch (e) {}
        }
        return null;
      };
      const fetchYahooMacro = async (sym, mode = 'basic') => {
        try {
          const range = (mode === 'tnx' || mode === 'vix') ? '1mo' : '5d';
          const json = await smartFetch(`https://query1.finance.yahoo.com/v8/finance/chart/${encodeURIComponent(sym)}?interval=1d&range=${range}`, 'json', 6000);
          const result = json?.chart?.result?.[0];
          const meta = result?.meta;
          if (!meta || meta.regularMarketPrice == null) return null;
          const price = parseFloat(meta.regularMarketPrice);
          const prev = meta.chartPreviousClose ?? meta.previousClose ?? price;
          const changePct = prev > 0 ? ((price - prev) / prev) * 100 : 0;
          const timestamps = result?.timestamp || [];
          const quote = result?.indicators?.quote?.[0] || {};
          const byDate = {};
          for (let i = 0; i < timestamps.length; i++) {
            const c = quote.close?.[i];
            if (c == null || isNaN(c)) continue;
            const dStr = new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Taipei' }).format(new Date(timestamps[i] * 1000));
            const h = quote.high?.[i] != null ? quote.high[i] : c;
            byDate[dStr] = { date: dStr, close: c, high: h };
          }
          if (meta.regularMarketTime) {
            const rtDate = new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Taipei' }).format(new Date(meta.regularMarketTime * 1000));
            byDate[rtDate] = { date: rtDate, close: price, high: Math.max(byDate[rtDate]?.high || price, price) };
          }
          const series = Object.keys(byDate).sort().map(k => byDate[k]);
          if (mode === 'tnx') {
            const prev5 = series.length >= 6 ? series[series.length - 6].close : (series.length >= 2 ? series[0].close : price);
            const roc5dBps = parseFloat(((price - prev5) * 100).toFixed(1));
            return { value: parseFloat(price.toFixed(2)), changePct: parseFloat(changePct.toFixed(2)), prev5dValue: parseFloat(prev5.toFixed(2)), roc5dBps };
          }
          if (mode === 'vix') {
            const recent20 = series.slice(-20);
            const peak20d = recent20.length > 0 ? Math.max(...recent20.map(d => d.high || d.close), price) : price;
            const retreatPct = peak20d > 0 ? parseFloat((((price - peak20d) / peak20d) * 100).toFixed(2)) : 0;
            let below20Streak = 0;
            for (let k = series.length - 1; k >= 0; k--) {
              if (series[k].close < 20) below20Streak++;
              else break;
            }
            return { value: parseFloat(price.toFixed(2)), changePct: parseFloat(changePct.toFixed(2)), peak20d: parseFloat(peak20d.toFixed(2)), retreatPct, below20Streak };
          }
          return { value: parseFloat(price.toFixed(2)), changePct: parseFloat(changePct.toFixed(2)) };
        } catch (e) { return null; }
      };
      const [fedRate, usCpiYoY, usUnrate, spread10Y2Y, us10Y, vix, dxy, twii] = await Promise.all([
        preMerged.fedRate ? Promise.resolve(preMerged.fedRate) : fetchNyFedEffr().then(r => r || fetchFred('FEDFUNDS', 'latest')),
        preMerged.usCpiYoY ? Promise.resolve(preMerged.usCpiYoY) : fetchFred('CPIAUCSL', 'yoy'),
        (preMerged.usUnrate && preMerged.usUnrate.sahmValue !== undefined) ? Promise.resolve(preMerged.usUnrate) : fetchFred('UNRATE', 'unrate'),
        (preMerged.spread10Y2Y && preMerged.spread10Y2Y.delta5dBps !== undefined) ? Promise.resolve(preMerged.spread10Y2Y) : fetchFred('T10Y2Y', 'spread'),
        (preMerged.us10Y && preMerged.us10Y.roc5dBps !== undefined) ? Promise.resolve(preMerged.us10Y) : fetchYahooMacro('^TNX', 'tnx'),
        (preMerged.vix && preMerged.vix.peak20d !== undefined && preMerged.vix.below20Streak !== undefined) ? Promise.resolve(preMerged.vix) : fetchYahooMacro('^VIX', 'vix'),
        preMerged.dxy ? Promise.resolve(preMerged.dxy) : fetchYahooMacro('DX-Y.NYB', 'basic'),
        preMerged.twii ? Promise.resolve(preMerged.twii) : fetchYahooMacro('^TWII', 'basic')
      ]);
      const updatedAt = new Intl.DateTimeFormat('sv-SE', {
        timeZone: 'Asia/Taipei', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit'
      }).format(new Date());
      const result = {
        updatedAt,
        _source: dataSource,
        fedRate: fedRate || lastValid.fedRate || null,
        usCpiYoY: usCpiYoY || lastValid.usCpiYoY || null,
        usUnrate: usUnrate || lastValid.usUnrate || null,
        spread10Y2Y: spread10Y2Y || lastValid.spread10Y2Y || null,
        us10Y: us10Y || lastValid.us10Y || null,
        vix: vix || lastValid.vix || null,
        dxy: dxy || lastValid.dxy || null,
        twii: twii || lastValid.twii || null
      };
      setMacroData(result);
	  const missingKeys = ['fedRate', 'usCpiYoY', 'usUnrate', 'spread10Y2Y', 'us10Y', 'vix'].filter(k => !result[k]);
	  addLog(missingKeys.length > 0 ? 'warn' : 'ok', 'MACRO', `總經載入完成（來源：${dataSource}）${missingKeys.length > 0 ? `｜缺漏：${missingKeys.join(', ')}` : '｜全指標齊全'}`);
      const nextValid = { ...lastValid };
      ['fedRate', 'usCpiYoY', 'usUnrate', 'spread10Y2Y', 'us10Y', 'vix', 'dxy', 'twii'].forEach(k => {
        if (result[k]) nextValid[k] = result[k];
      });
      nextValid.updatedAt = updatedAt;
      nextValid._source = dataSource;
      localStorage.setItem('alpha_macro_last_valid', JSON.stringify(nextValid));
      if (hasCompleteFredData(result)) {
        localStorage.setItem('alpha_macro_data_cache', JSON.stringify({ cacheDate: today, data: result }));
      }
      return result;
    } catch (e) {
      return null;
    } finally {
      setMacroLoading(false);
    }
  }, [gasWebAppUrl, sheetUrl, reportSheetUrl, persistYieldRocState, persistVixTiltState, persistBearSteepTiltState]);
  const processData = (data, pricesMap, extraMap = {}) => {
    const currentUsdRate = pricesMap['TWD=X'] || 30; 
    const enrichedData = data.map((item, index) => {
      const shares = parseFloat(item['股數']) || 0;
      const buyPriceRaw = parseFloat(item['價格']) || 0; 
      const costBasisRaw = parseFloat(item['金額']) || 0; 
      const symbol = item['標的'];
      const category = item['類別'];
      const name = item['名稱'] || '';
	  const isCashDeposit = isCashOrDeposit(category, symbol);
      const cashCurrency = isCashDeposit ? getCashCurrencyCode(symbol) : null;
      const isTD = Boolean(isCashDeposit && cashCurrency);
      const isUS = isUsAsset(symbol) || Boolean(isTD && cashCurrency !== 'TWD');
      let fxRate = 1; let currentPriceRaw = buyPriceRaw;
      if (isTD) {
        const currency = cashCurrency;
        if (currency === 'TWD') { fxRate = 1; } else { const ticker = currency === 'USD' ? 'TWD=X' : `${currency}TWD=X`; fxRate = pricesMap[ticker] || 1; }
        currentPriceRaw = 1;
      } else if (isUS) { fxRate = currentUsdRate; currentPriceRaw = pricesMap?.[symbol] || buyPriceRaw;
      } else { fxRate = 1; currentPriceRaw = isCashDeposit ? buyPriceRaw : (pricesMap?.[symbol] || buyPriceRaw); }
      const buyPriceTwd = buyPriceRaw * fxRate; const currentPriceTwd = currentPriceRaw * fxRate; const costBasisTwd = costBasisRaw; 
      const marketValueTwd = shares * currentPriceTwd;
      const assetType = detectAssetType(symbol, name, category);
      let taxRate = 0; let feeRate = 0;
      if (!isUS && !isCashDeposit) {
        feeRate = 0.001425 * feeDiscount;
        if (assetType === 'ETF') taxRate = 0.001; else if (assetType === 'BOND') taxRate = 0; else taxRate = 0.003; 
      }
      const estimateFee = Math.round(marketValueTwd * feeRate); const estimateTax = isCashDeposit ? 0 : Math.round(marketValueTwd * taxRate);
      const feeFinal = isCashDeposit ? 0 : estimateFee;
      const grossProfit = marketValueTwd - costBasisTwd; const netProfit = grossProfit - feeFinal - estimateTax;
      const calculatedBuyPriceTwd = shares > 0 ? costBasisTwd / shares : 0; const roi = costBasisTwd > 0 ? netProfit / costBasisTwd : 0;

      return { 
        ...item, id: index, shares, isUS, isTD,
        buyPrice: calculatedBuyPriceTwd, currentPrice: currentPriceTwd, currentPriceRaw,
        buyPriceRaw, costBasis: costBasisTwd, marketValue: marketValueTwd, 
        profitLoss: netProfit, grossProfit, estimateFee: feeFinal, estimateTax, roi, 
        isRealData: !!(pricesMap?.[symbol] || (isTD && pricesMap?.[isTD ? (symbol.replace('-TD','')==='USD'?'TWD=X':`${symbol.replace('-TD','')}TWD=X`) : ''])),
        priceDate: extraMap[symbol]?.dateStr, priceSource: extraMap[symbol]?.priceSource
      };
    });
    rawDataRef.current = data;
    setPortfolioData(enrichedData); setRawData(data);
  };
  const fetchRealTimePrices = async (data, forceUpdate = false, watchlistOverride = null) => {
    if (globalAbortRef.current) globalAbortRef.current.abort();
    globalAbortRef.current = new AbortController();
    const signal = globalAbortRef.current.signal;
    setPriceLoading(true); setUpdateError(null); setLoadingMessage('更新即時股價中...');
    const activeWatchlist = Array.isArray(watchlistOverride) ? watchlistOverride : watchlistRef.current;
    const uniqueSymbols = [...new Set([
      ...(Array.isArray(data) ? data.map(item => item['標的']) : []),
      ...activeWatchlist.map(w => w.symbol)
    ].filter(Boolean))];
    const cashSymbolSet = new Set(
		(Array.isArray(data) ? data : [])
		.filter(item => isCashOrDeposit(item['類別'], item['標的']))
		.map(item => String(item['標的'] || '').trim()));
	const symbolsToFetchList = uniqueSymbols.filter(s => !cashSymbolSet.has(s) && !isCashOrDeposit('', s));
		cashSymbolSet.forEach(cs => {
			const curr = getCashCurrencyCode(cs);
			if (curr && curr !== 'TWD') {
				const fxSym = curr === 'USD' ? 'TWD=X' : `${curr}TWD=X`;
				if (!symbolsToFetchList.includes(fxSym)) symbolsToFetchList.push(fxSym);
			}
	});
    if (!symbolsToFetchList.includes('TWD=X')) symbolsToFetchList.push('TWD=X');
    if (!symbolsToFetchList.includes('^TNX')) symbolsToFetchList.push('^TNX');
    if (!symbolsToFetchList.includes('^TYX')) symbolsToFetchList.push('^TYX');
    const tePromise = fetchTradingEconomicsYields(signal);
    const symbolToName = {};
    if (Array.isArray(data)) data.forEach(item => { symbolToName[item['標的']] = item['名稱']; });
    activeWatchlist.forEach(w => { if (!symbolToName[w.symbol]) symbolToName[w.symbol] = w.name; });
    const newPrices = { ...realTimePrices }; const newEtfData = { ...etfExtraData };
    const misPriceMap = {}; const misPrevPriceMap = {}; const misTimeMap = {}; const misEtfNavMap = {}; const misEtfPriceMap = {};
    try {
	  addLog('info', 'PRICE', `開始更新 ${symbolsToFetchList.length} 檔標的與匯率/殖利率即時報價...`);
      if (signal.aborted) throw new Error('AbortError');
      const [twseEodRes, tpexEodRes] = await Promise.all([
        withTimer("TWSE_EOD", () => fetchOfficialDataWithDegradation('https://openapi.twse.com.tw/v1/exchangeReport/STOCK_DAY_ALL', signal)),
        withTimer("TPEx_EOD", () => fetchOfficialDataWithDegradation('https://www.tpex.org.tw/openapi/v1/tpex_mainboard_quotes', signal))
      ]);

      if (Array.isArray(twseEodRes)) { twseEodRes.forEach(item => { const code = getPureCode(item.Code || item.code); const rawPrice = item.ClosingPrice || item.closingPrice; if (code && rawPrice && rawPrice !== '--' && rawPrice !== '---') { const price = parseFloat(String(rawPrice).replace(/,/g, '')); if (!isNaN(price) && price > 0) misPriceMap[code] = price; } }); }
      if (Array.isArray(tpexEodRes)) { tpexEodRes.forEach(item => { const code = getPureCode(item.SecuritiesCompanyCode || item.Symbol || item.SecuCode || item.code); const rawPrice = item.Close || item.ClosePrice || item.close; if (code && rawPrice && rawPrice !== '--' && rawPrice !== '---') { const price = parseFloat(String(rawPrice).replace(/,/g, '')); if (!isNaN(price) && price > 0) misPriceMap[code] = price; } }); }

      if (signal.aborted) throw new Error('AbortError');
      const etfSymbols = symbolsToFetchList.filter(s => symbolToName[s]?.includes('ETF') || s.startsWith('00'));
      if (etfSymbols.length > 0) {
        const misCacheBuster = isTaiwanTradingHours(twseHolidays) ? Date.now() : getLogicalTradingDate(twseHolidays, false).replace(/-/g, '');
        const misEtfText = await withTimer("MIS_ETF", () => smartFetch(`https://mis.twse.com.tw/stock/data/all_etf.txt?_=${misCacheBuster}`, 'text', 6000, signal));
        let misEtfRes = null;
        if (misEtfText) { try { misEtfRes = JSON.parse(misEtfText); localStorage.setItem('ALPHA_ETF_BACKUP', misEtfText); } catch (e) {} } 
        else { const backup = localStorage.getItem('ALPHA_ETF_BACKUP'); if (backup) { try { misEtfRes = JSON.parse(backup); } catch (e) {} } }
        if (misEtfRes && misEtfRes.a1) {
          let etfData = []; misEtfRes.a1.forEach((investmentTrust) => { if (investmentTrust.msgArray !== undefined) { investmentTrust.msgArray.forEach((etf) => etfData.push(etf)); } });
          etfData.forEach(item => {
            const code = getPureCode(item.a);
            if (item.f && item.f !== '-') { const nav = parseFloat(String(item.f).replace(/,/g, '')); if (!isNaN(nav)) misEtfNavMap[code] = nav; }
            if (item.e && item.e !== '-') { const price = parseFloat(String(item.e).replace(/,/g, '')); if (!isNaN(price) && price > 0) misEtfPriceMap[code] = price; }
          });
        }
      }
      const twSymbols = symbolsToFetchList.filter(s => s.includes('.TW') || s.includes('.TWO'));
      const missingTwSymbols = twSymbols.filter(s => !misEtfPriceMap[getPureCode(s)] && !misPriceMap[getPureCode(s)]);
      if (missingTwSymbols.length > 0) {
        for (let i = 0; i < missingTwSymbols.length; i += 40) {
          if (signal.aborted) throw new Error('AbortError');
          const chunk = missingTwSymbols.slice(i, i + 40);
          const queryList = chunk.map(s => `${s.includes('.TWO') ? 'otc' : 'tse'}_${getPureCode(s)}.tw`).join('|');
          const priceRes = await withTimer(`MIS_Price_Chunk_${i/40}`, () => smartFetch(`https://mis.twse.com.tw/stock/api/getStockInfo.jsp?ex_ch=${queryList}`, 'json', 4500, signal));
          if (priceRes && priceRes.msgArray) {
            priceRes.msgArray.forEach(item => {
              const pureCode = getPureCode(item.c); const price = parseFloat(item.z !== '-' ? item.z : item.y); const yClose = parseFloat(item.y); 
              if (!isNaN(price) && price > 0) { misPriceMap[pureCode] = price; misTimeMap[pureCode] = `${item.d.substring(4,6)}/${item.d.substring(6,8)} ${item.t}`; }
              if (!isNaN(yClose) && yClose > 0) { misPrevPriceMap[pureCode] = yClose; }
            });
          }
        }
      }
      if (signal.aborted) throw new Error('AbortError');
      const logicalMisDate = getLogicalTradingDate(twseHolidays, false).substring(5).replace('-', '/');
      const logicalEodDate = getLogicalTradingDate(twseHolidays, true).substring(5).replace('-', '/');
      symbolsToFetchList.forEach(symbol => {
        const pureCode = getPureCode(symbol); const extra = newEtfData[symbol] || {}; const isEtf = symbolToName[symbol]?.includes('ETF') || symbol.startsWith('00');
        if (isEtf && misEtfPriceMap[pureCode]) {
          newPrices[symbol] = misEtfPriceMap[pureCode]; extra.priceSource = "MIS(e)現價";
          if (isTaiwanTradingHours(twseHolidays)) {
            const { h, min } = getTaipeiTime();
            extra.dateStr = `${logicalMisDate} ${String(h).padStart(2,'0')}:${String(min).padStart(2,'0')}`;
          } else {
            extra.dateStr = `${logicalMisDate} 13:30`;
          }
        } else if (misPriceMap[pureCode]) {
          newPrices[symbol] = misPriceMap[pureCode];
          extra.dateStr = misTimeMap[pureCode] || logicalEodDate;
          extra.priceSource = misTimeMap[pureCode] ? "MIS個股" : "官方收盤";
        }
        if (misPrevPriceMap[pureCode]) extra.prevClose = misPrevPriceMap[pureCode];
        if (isEtf && misEtfNavMap[pureCode]) { extra.nav = misEtfNavMap[pureCode]; extra.navSource = "MIS(f)淨值"; }
        newEtfData[symbol] = extra;
      });
      const symbolsForYahoo = symbolsToFetchList.filter(symbol => (!newPrices[symbol] || isUsAsset(symbol) || symbol === 'TWD=X' || symbol.startsWith('^')));
      if (symbolsForYahoo.length > 0) {
        for (const symbol of symbolsForYahoo) {
          if (signal.aborted) throw new Error('AbortError');
          try {
            const result = await withTimer(`Yahoo_Chart_${symbol}`, () => smartFetch(`https://query1.finance.yahoo.com/v8/finance/chart/${encodeURIComponent(symbol)}?interval=1d&range=1d`, 'json', 4500, signal));
            const meta = result?.chart?.result?.[0]?.meta;
            if (meta && meta.regularMarketPrice !== undefined) {
              newPrices[symbol] = meta.regularMarketPrice; const extra = { ...newEtfData[symbol] }; extra.priceSource = "Yahoo";
              if (meta.regularMarketTime) extra.dateStr = new Intl.DateTimeFormat('zh-TW', {timeZone: 'Asia/Taipei', month:'2-digit', day:'2-digit', hour:'2-digit', minute:'2-digit'}).format(new Date(meta.regularMarketTime * 1000));
              if (meta.previousClose !== undefined) extra.prevClose = meta.previousClose;
              newEtfData[symbol] = extra;
            }
          } catch (e) {}
          if (!signal.aborted) await delay(1000); 
        }
      }
      const teYields = await tePromise;
      setUsBondYields({ '10Y': teYields['10Y'] || newPrices['^TNX'] || null, '20Y': teYields['20Y'] || newPrices['^TYX'] || null, '30Y': teYields['30Y'] || newPrices['^TYX'] || null });

      symbolsToFetchList.forEach(symbol => {
        const extra = newEtfData[symbol] || {}; const name = symbolToName[symbol] || '';
        if (!extra.yield && (name.includes('美債') || name.includes('債'))) {
          if (name.includes('20年')) { extra.yield = teYields['20Y'] || newPrices['^TYX']; extra.yieldSource = "BM(20Y)"; } 
          else { extra.yield = teYields['10Y'] || newPrices['^TNX']; extra.yieldSource = "BM(10Y)"; }
        }
        newEtfData[symbol] = extra;
      });
      savePriceCache(newPrices, newEtfData);
	  const fetchedCount = uniqueSymbols.filter(s => !cashSymbolSet.has(s) && !isCashOrDeposit('', s) && newPrices[s] != null).length;
      const missingList = uniqueSymbols.filter(s => !cashSymbolSet.has(s) && !isCashOrDeposit('', s) && newPrices[s] == null);
      addLog(missingList.length > 0 ? 'warn' : 'ok', 'PRICE', `即時報價更新完成：成功 ${fetchedCount} 檔${missingList.length > 0 ? `｜失敗：${missingList.join(', ')}` : ''}`);
      setRealTimePrices(newPrices); setEtfExtraData(newEtfData); setHistoricalData({});
      setPriceLoading(false); setLastUpdated(new Date()); setLoadingMessage('更新即時股價中...'); 
      processData(data, newPrices, newEtfData);
    } catch(e) {
      if (e.message.includes('AbortError') || signal.aborted) return;
      setPriceLoading(false);
    }
  };
  fetchRealTimePricesRef.current = fetchRealTimePrices;
  const callGeminiWithFallback = async (prompt, customTemperature = 0.2, parentSignal = null) => {
    if (!geminiApiKey) {
      setToast("請先至「設定」頁面輸入 Google Gemini API Key");
      setActiveTab('config');
      throw new Error("請先設定 API Key");
    }
    const models = [...new Set([selectedModel, ...AVAILABLE_MODELS.map(m => m.id)])];
    const backoffDelays = [1000, 2000, 4000, 8000, 16000];
    for (const model of models) {
      if (parentSignal?.aborted) throw new Error('AbortError: 手動中止');
      for (let retry = 0; retry <= 5; retry++) {
        if (parentSignal?.aborted) throw new Error('AbortError: 手動中止');
        if (retry > 0) await new Promise(res => setTimeout(res, backoffDelays[retry - 1]));
        const controller = new AbortController(); const timeoutId = setTimeout(() => controller.abort(), 45000); 
        const abortHandler = () => controller.abort();
        if (parentSignal) parentSignal.addEventListener('abort', abortHandler);
        try {
          const response = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${geminiApiKey}`, {
            method: 'POST', headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ contents: [{ parts: [{ text: prompt }] }], generationConfig: { maxOutputTokens: 8192, temperature: customTemperature } }),
            signal: controller.signal
          });
          clearTimeout(timeoutId);
          if (!response.ok) {
            let errMsg = await response.text(); try { const errData = JSON.parse(errMsg); if (errData.error?.message) errMsg = errData.error.message; } catch (e) {}
            if ((response.status === 400 && errMsg.toLowerCase().includes('api key')) || response.status === 403) throw new Error(`API Key 無效 (${errMsg})`);
            if (response.status === 404) break;
            throw new Error(`HTTP ${response.status} - ${errMsg}`);
          }
          const data = await response.json(); 
          const parts = data.candidates?.[0]?.content?.parts;
          const text = parts ? parts.map(p => p.text || '').join('') : '';
          if (text) return { text, model }; 
        } catch (err) {
          clearTimeout(timeoutId);
          if (err.name === 'AbortError' || String(err.message).includes('AbortError')) {
            if (parentSignal?.aborted) throw new Error('AbortError: 手動中止');
          }
          if (String(err.message).includes('API Key 無效')) throw err;
        } finally {
          if (parentSignal) parentSignal.removeEventListener('abort', abortHandler);
        }
      }
    }
    throw new Error(`AI 連線失敗 (已達嘗試上限)，請稍後再試或檢查額度狀態`);
  };
  const generatePortfolioHealthCheck = async () => {
    if (!geminiApiKey) {
      setToast("請先於「設定」頁面輸入 Google Gemini API Key");
      setActiveTab('config');
      return;
    }
    if (isHealthChecking) return;
    setIsHealthChecking(true); setPortfolioHealth(null);
    const totalAsset = summary.totalValue;
    const allHoldingsWithPct = sortedHoldings.map(h => {
      const label = h.isCashDeposit
        ? '現金/高利率定存'
        : STRATEGY_PROFILES[resolveStrategyProfile(h['標的'], h['名稱'], h['類別'], investmentSettings[h['標的']])].label;
      return `${h['名稱']}(${h['標的']}/${label}): ${formatPercent(h.marketValue / totalAsset)}`;
    }).join(', ');
    const allocationStr = allocationData.map(d => `${d.name} ${formatPercent(d.percentage)}`).join(', ');
	const y10ValHealth = macroData?.us10Y?.value ?? (usBondYields['10Y'] ? Number(usBondYields['10Y']) : null);
	const adviceHealth = evaluateMacroAdvice(macroData, y10ValHealth);
	const targetPlanHealth = evaluateMacroTargetAllocation({
      macroData, advice: adviceHealth, yieldRocPaused, vixTiltActive, bearSteepTiltActive, holdings: aggregatedHoldings, investmentSettings
    });
    const targetGapStr = targetPlanHealth.buckets
      .map(b => `${b.label}: 目前${b.actualPct.toFixed(1)}%/目標${b.targetPct}%(差異${b.diffPct >= 0 ? '+' : ''}${b.diffPct.toFixed(1)}%${b.isCorePassiveDilution ? '｜防禦期核心只停買稀釋、不主動殺低賣出' : ''})`)
      .join('、');
    const macroContextStr = formatMacroPromptText(macroData);
     const prompt = `角色：首席風險經理與投資長。
評估投資組合：總資產(含現金)${formatCurrency(summary.totalValue)}、其中純投資市值${formatCurrency(summary.investedValue)}／投入成本${formatCurrency(summary.investedCost)}／未實現淨損益${formatCurrency(summary.investedPL)}／純投資ROI=${formatPercent(summary.investedROI)}、現金與高利定存${formatCurrency(summary.cashValue)}(占總資產${summary.cashWeightPct.toFixed(1)}%${summary.hasForeignCash ? `／外幣匯兌損益${formatCurrency(summary.cashFxPL)}` : ''})、含現金總資產報酬率=${formatPercent(summary.totalROIWithCash)}、類別配置：${allocationStr}。
${macroContextStr},目前總經目標配置與籌碼差異：${targetGapStr}。

請結合上述總體經濟環境（含殖利率ROC動量、利差陡峭化與薩姆規則狀態）與以下任務進行深度分析：
【對投資組合進行壓力測試】
分析這個投資組合：［${allHoldingsWithPct}］。
找出集中風險、產業曝險、地區曝險、重複押注、隱藏關聯，以及市場拋售時可能同步反應的部位。
接著模擬：
- 市場修正10%
- 熊市下跌20%
- 利率上升
- 經濟衰退
提出可行的分散或避險方式，並說明各自取捨。
嚴格格式輸出(無Markdown代碼)：
[SCORE] 0-100分數
[RISK] 低風險/中低風險/中風險/中高風險/高風險
[COMMENT] 詳細總體分析報告與上述壓力測試結果（包含風險曝險診斷、四種極端情境模擬、分散或避險方式與取捨）
[SUGGESTION] 列3點最具體的調整與避險建議，每點一行`;
    try {
      const { text } = await callGeminiWithFallback(prompt);
      const scoreMatch = text.match(/\[SCORE\]\s*(\d+)/i); const riskMatch = text.match(/\[RISK\]\s*(.+)/i); const commentMatch = text.match(/\[COMMENT\]\s*([\s\S]*?)\s*(?=\[SUGGESTION\]|$)/i); const suggestionMatch = text.match(/\[SUGGESTION\]\s*([\s\S]*)/i);
      setPortfolioHealth({ score: scoreMatch ? parseInt(scoreMatch[1]) : 0, risk: riskMatch ? String(riskMatch[1]).trim() : "未知", comment: commentMatch ? String(commentMatch[1]).trim() : "解析失敗", suggestions: suggestionMatch ? String(suggestionMatch[1]).trim().split('\n').filter(s => s.trim().length > 0) : [] });
    } catch (err) { setPortfolioHealth({ score: 0, risk: "Error", comment: String(err.message), suggestions: [] }); } finally { setIsHealthChecking(false); }
  };
  const generateFullAnalysis = async (symbol, data, forceUpdate = false, metaPrevCloseOverride = null, customAnalysisType = 'DEFAULT') => {
    if (!data || data.length === 0) { setIsAiSummarizing(false); return; }
    if (aiAbortControllerRef.current) aiAbortControllerRef.current.abort();
    aiAbortControllerRef.current = new AbortController();
    const signal = aiAbortControllerRef.current.signal;
    analysisInProgressRef.current[symbol] = true;
    const cacheKey = customAnalysisType === 'STRATEGY_BACKTEST' ? `${symbol}_BACKTEST` : symbol;
    try {
      const latest = data[data.length - 1]; const prevDay = data.length > 1 ? data[data.length - 2] : null; const dataDate = latest.date;
      const today = getTodayDate(); const cache = getAiCache();

      if (!forceUpdate && cache[cacheKey] && cache[cacheKey].date === today && cache[cacheKey].summary && cache[cacheKey].detail) {
        if (activeHistorySymbolRef.current === symbol && aiAnalysisType === customAnalysisType) {
          setAiSummary(String(cache[cacheKey].summary)); setAiDetail(String(cache[cacheKey].detail));
          if (cache[cacheKey].signal) setAiSignals(prev => ({ ...prev, [cacheKey]: cache[cacheKey].signal }));
          setUsedModel(cache[cacheKey].model); setIsCachedResult(true); setIsDetailExpanded(true); setIsAiSummarizing(false); 
        }
        delete analysisInProgressRef.current[symbol];
        return;
      }
      if (activeHistorySymbolRef.current === symbol && aiAnalysisType === customAnalysisType) {
        setIsAiSummarizing(true); setAiSummary(null); setAiDetail(null); setUsedModel(null); setIsCachedResult(false); 
        setAiProgressMsg("準備進行多次獨立分析..."); 
      }
      setAiSignals(prev => { const next = { ...prev }; delete next[cacheKey]; return next; });
      const assetInfo = tradableSymbols.find(t => t['標的'] === symbol);
      const stockName = assetInfo?.['名稱'] || symbol; const category = assetInfo?.['類別'] || '股票'; const assetType = detectAssetType(symbol, stockName, category);
      const isLongBond = isLongTermBond(stockName, symbol);
	  const benchmarkYield = isLongBond ? (usBondYields['20Y'] || usBondYields['30Y']) : usBondYields['10Y'];
      const etfData = etfExtraData[symbol];
      const settings = investmentSettings[symbol] || { type: 'CORE', isDCA: false, addon: 'PYRAMID', addon2: 'NONE', autoAnalyze: true };
      const profileId = resolveStrategyProfile(symbol, stockName, category, settings);
      const profileMeta = STRATEGY_PROFILES[profileId];
      const classLabel = `${ASSET_TYPES[profileMeta.type]?.label || '核心資產'} / ${profileMeta.label}`;
      const isDCA = settings.isDCA;
      const currentPrice = realTimePrices[symbol] || latest.close; 
      let prevClose = prevDay ? prevDay.close : latest.close;
      const truePrevClose = metaPrevCloseOverride ?? etfData?.prevClose;
      if (truePrevClose !== undefined && truePrevClose !== null && !isNaN(truePrevClose)) prevClose = truePrevClose;
      const bias20Pct = (latest.MA20 && latest.MA20 > 0) ? ((currentPrice - latest.MA20) / latest.MA20) * 100 : null;
      const us10YVal = macroData?.us10Y?.value ?? (usBondYields['10Y'] ? Number(usBondYields['10Y']) : null);
	  
      const ledgerState = ledgerResult.ledgerMap[symbol];
      const hasBoughtThisMonth = Boolean(ledgerState?.hasBoughtThisMonth);
      const addOnCountThisMonth = ledgerState?.addOnCountThisMonth || 0;
      const maxPriceThisMonth = ledgerState?.maxPriceThisMonth || 0;
	  const avgCost = ledgerState?.hasPosition ? (assetInfo?.isUS ? ledgerState.avgCostRaw : ledgerState.avgCostTwd) : 0;
	  
	  const etfPremiumPct = (etfData?.nav && etfData.nav > 0 && currentPrice > 0)
        ? ((currentPrice - etfData.nav) / etfData.nav) * 100
        : null;

      const rc = evaluatePositionRiskControls({
        symbol,
        name: stockName,
        etfPremiumPct,
        currentPrice,
        avgCost: ledgerState?.hasPosition ? (assetInfo?.isUS ? ledgerState.avgCostRaw : ledgerState.avgCostTwd) : 0,
        ma60: latest.MA60,
        atr20: latest.ATR20,
        chartData: data,
        hasPosition: ledgerState ? ledgerState.hasPosition : Boolean(assetInfo?.shares > 0),
        shares: ledgerState?.shares ?? assetInfo?.shares ?? 0,
        isUS: assetInfo ? Boolean(assetInfo.isUS) : isUsAsset(symbol),
        prevClose,
        bbu: latest.BBU ?? null,
        waveStartDate: ledgerState?.waveStartDate || null,
        latestBuyDate: ledgerState?.lastBuyDate || null,
        lastClearedDate: ledgerState?.lastClearedDate || null,
        us10YVal,
        isCore: profileMeta.type === 'CORE',
        profileId,
        macroData,
        prevYieldRocPaused: yieldRocPaused,
        persistedRightSideState: rightSideStates[symbol] || null,
        ledgerTier1Executed: Boolean(ledgerState?.tier1Executed),
        ledgerTier1Date: ledgerState?.tier1ExecutedDate || '',
        ledgerTier2Executed: Boolean(ledgerState?.tier2Executed),
        ledgerTier2Date: ledgerState?.tier2ExecutedDate || '',
        manualTrailingExec: trailingExecStates[symbol] || null
      });
      const {
		isCore, isThemeSatellite, hasPosition, waveStartDate, lastClearedDate,
		isHighRateEnv, hardStopThreshold, belowMA60,
		isAddOnFrozen, unrealizedRoiPct, recentPeak60d, drawdown60dPct,
		wavePeakPrice, peakRoiPct, waveDrawdownPct, atr20, atr20Pct,
		atrEntryStopPrice, atrChannelStopPrice, isAtrStopTriggered,
		tier1DrawdownThreshold, isTrailingTier1Armed, trailingTier1ReducePrice,
		tier1AlreadyDone, tier1ExecutedDate, isTrailingStopReduce25,
		isTrailingStopArmed, trailingReducePrice, trailingExitAllPrice,
		tier2AlreadyDone, tier2ExecutedDate, isTrailingStopReduce50, isTrailingStopExitAll,
		isEmergencyExit, sizingInfo, rightSide
		} = rc;
      const { volFilter, regime, effectiveMultiplier, adjustedTiers, sizingWeight, sizingReason } = sizingInfo;
      const isRightSideConfirmedBuy = rightSide.status === 'CONFIRMED_BUY';
      const isRightSideWaiting = rightSide.status === 'WAITING';
            const trailingStatusText = rc.isBondCore
        ? (rc.isBondCoreBaseProtected
          ? `兩段式鎖利皆已完成，進入【核心領息底倉保護模式】(保留約32.5%防禦底倉，不再觸發移動鎖利)`
          : rc.isBondTrailingArmed
            ? `債券專屬兩段鎖利已啟動(${rc.isLongBond ? '長天期' : '中短天期'}債｜曾賺+${peakRoiPct.toFixed(2)}%>=+${rc.bondTrailingArmPct}%｜第一道-${rc.bondTier1DrawdownPct}%減35%價=${formatPrice(rc.bondTier1ReducePrice)}${tier1AlreadyDone ? '[已執行]' : ''} / 第二道-${rc.bondTier2DrawdownPct}%剩餘減50%價=${formatPrice(rc.bondTier2ReducePrice)}${tier2AlreadyDone ? '[已執行]' : ''}｜目前回撤${waveDrawdownPct.toFixed(2)}%)`
            : `未啟動(${rc.isLongBond ? '長天期' : '中短天期'}債｜波段最高獲利=${peakRoiPct !== null ? (peakRoiPct >= 0 ? '+' : '') + peakRoiPct.toFixed(2) + '%' : '無'}｜達+${rc.bondTrailingArmPct}%啟動兩段留底鎖利)`)
        : isTrailingStopArmed
          ? `高層已啟動(曾賺+${peakRoiPct.toFixed(2)}%>=35%｜50%減碼價=${formatPrice(trailingReducePrice)} / 全出清價=${formatPrice(trailingExitAllPrice)}｜目前回撤${waveDrawdownPct.toFixed(2)}%)`
          : isTrailingTier1Armed
            ? `主題衛星第一層已啟動(曾賺+${peakRoiPct.toFixed(2)}%>=20%｜回撤門檻max(8%,2×ATR%)=${tier1DrawdownThreshold.toFixed(2)}%｜25%減碼價=${formatPrice(trailingTier1ReducePrice)}｜目前回撤${waveDrawdownPct.toFixed(2)}%)`
            : `未啟動(波段最高獲利=${peakRoiPct !== null ? (peakRoiPct >= 0 ? '+' : '') + peakRoiPct.toFixed(2) + '%' : '無'}｜${isThemeSatellite ? '+20%啟動第一層' : '+35%啟動'})`;
      const atrContextText = isThemeSatellite
        ? `\n- 主題型衛星 20日 ATR 動態波幅通道停損：ATR(20)=${atr20 != null ? formatPrice(atr20) : '無'} (${atr20Pct != null ? atr20Pct.toFixed(2) + '%' : '--'})｜成本停損價(avgCost - ${rc.atrStopMultiplier}×ATR20)=${atrEntryStopPrice != null ? formatPrice(atrEntryStopPrice) : '無'}｜波段通道參考(wavePeak - ${rc.atrStopMultiplier}×ATR20)=${atrChannelStopPrice != null ? formatPrice(atrChannelStopPrice) : '無'}。`
        : '';
      const isWatchlistOnly = !rc.hasPosition && (Boolean(assetInfo?.isWatchlist) || !rc.lastClearedDate);
      const holdingContext = rc.hasPosition
        ? `持倉現況：標的策略類型=${profileMeta.label}、目前剩餘持股=${rc.exitPlan.totalSharesText}、平均成本=${avgCost > 0 ? formatPrice(avgCost) : '無'}、未實現報酬率=${unrealizedRoiPct !== null ? (unrealizedRoiPct >= 0 ? '+' : '') + unrealizedRoiPct.toFixed(2) + '%' : '無'}、波段最高價=${wavePeakPrice > 0 ? formatPrice(wavePeakPrice) : '無'}(距高點回撤${waveDrawdownPct.toFixed(2)}%)、近60日高點=${recentPeak60d > 0 ? formatPrice(recentPeak60d) : '無'}(回落${drawdown60dPct.toFixed(2)}%)、月線乖離=${bias20Pct !== null ? (bias20Pct >= 0 ? '+' : '') + bias20Pct.toFixed(2) + '%' : '無'}、季線狀態=${belowMA60 ? '已跌破MA60' : '站穩MA60之上'}。${atrContextText}\n階梯式移動鎖利狀態：${trailingStatusText}。`
        : isWatchlistOnly
          ? `持倉現況：標的策略類型=${profileMeta.label}、狀態=【觀察名單（尚未建倉，持股=0股）】、近60日高點=${recentPeak60d > 0 ? formatPrice(recentPeak60d) : '無'}(回落${drawdown60dPct.toFixed(2)}%)、月線乖離=${bias20Pct !== null ? (bias20Pct >= 0 ? '+' : '') + bias20Pct.toFixed(2) + '%' : '無'}、季線狀態=${belowMA60 ? '已跌破MA60' : '站穩MA60之上'}。請專注評估現在是否適合首次進場投資，嚴禁輸出 REDUCE 或 SELL_ALL。`
          : `持倉現況：標的策略類型=${profileMeta.label}、目前空手(已出清歸零${rc.lastClearedDate ? `於${rc.lastClearedDate}` : ''})、近60日高點=${recentPeak60d > 0 ? formatPrice(recentPeak60d) : '無'}(回落${drawdown60dPct.toFixed(2)}%)、月線乖離=${bias20Pct !== null ? (bias20Pct >= 0 ? '+' : '') + bias20Pct.toFixed(2) + '%' : '無'}、季線狀態=${belowMA60 ? '已跌破MA60' : '站穩MA60之上'}。禁止輸出 REDUCE 或 SELL_ALL。`;
	  const ep = rc.exitPlan;
      const fmtOptP = (v) => (v != null && !isNaN(v)) ? formatPrice(v) : '--';
      const exitExecutionPrompt = !rc.hasPosition
        ? (isWatchlistOnly
          ? `【觀察名單首次建倉評估規格】：目前為觀察名單 (0股)，無可賣出部位，禁止輸出 REDUCE 或 SELL_ALL。請評估現在是否適合投資，並提供分批建倉參考價（S1=${formatPrice(currentPrice * (1 - adjustedTiers[0] / 100))} / S2=${formatPrice(currentPrice * (1 - adjustedTiers[1] / 100))} / S3=${formatPrice(currentPrice * (1 - adjustedTiers[2] / 100))}，權重 ${sizingWeight.toFixed(2)}x）。`
          : `【停利／停損出場執行規格】：目前空手 (0股)，無可賣出部位，禁止輸出 REDUCE 或 SELL_ALL。`)
        : rc.isBondCore
          ? [
              `【債券型核心方案 B：兩段式減碼與留底輪動清單 (程式精算，目前持有 ${ep.totalSharesText}，嚴禁輸出 SELL_ALL，請嚴格引用以下數字)】：`,
              `- 一般逢高輪動減碼 (${ep.generalReducePct}%)：限「現價/收盤價 >= ${fmtOptP(ep.generalReduceMinPrice)} (昨收) 以上」賣出 ${ep.sellGeneralText}（賣出後剩餘 ${ep.remainAfterGeneralText}）${ep.generalReduceRefHighPrice ? `；過熱壓力參考布林上軌 >= ${fmtOptP(ep.generalReduceRefHighPrice)}` : ''}；觸發條件：獲利 >= +${rc.bondGeneralRoiPct}% 且 (RSI>72 或 月線正乖離>+${rc.bondGeneralBiasPct}% 或 ETF溢價>+${rc.bondGeneralPremPct}%${etfPremiumPct !== null ? `[目前${etfPremiumPct >= 0 ? '+' : ''}${etfPremiumPct.toFixed(2)}%]` : ''} 或 10Y<3.5%)，或 10Y<3.5% 且已有獲利時輪動回股市。`,
              `- 鎖利第一道 (${rc.isLongBond ? '長債+18%' : '中短債+10%'}啟動價 ${fmtOptP(rc.bondTrailingArmPrice)})：啟動後當「收盤價/現價 <= ${fmtOptP(rc.bondTier1ReducePrice)} (回撤-${rc.bondTier1DrawdownPct}%)」賣出 35% 即 ${ep.sellTier1Text}（剩餘 ${ep.remainAfterTier1Text}）${rc.tier1AlreadyDone ? '【本波段已執行，勿重複觸發】' : ''}。`,
              `- 鎖利第二道 (${rc.isLongBond ? '長債+18%' : '中短債+10%'}啟動價 ${fmtOptP(rc.bondTrailingArmPrice)})：啟動後當「收盤價/現價 <= ${fmtOptP(rc.bondTier2ReducePrice)} (回撤-${rc.bondTier2DrawdownPct}%)」賣出剩餘部位 50% 即 ${ep.sellTier2Text}（保留核心領息底倉 ${ep.remainAfterTier2Text}）${rc.tier2AlreadyDone ? '【本波段已執行，已保留核心領息底倉】' : ''}。`,
              `※ 輸出規範：債券核心永遠不因移動鎖利而全數清倉 (禁止輸出 SELL_ALL)；若給出 REDUCE，[SUMMARY] 與 [DETAIL] 必須明確寫出「收盤價/現價 >= 或 <= 某價位賣出多少股（及剩餘底倉股數）」。`
            ].join('\n')
          : [
              `【停利／停損明確賣出價位與股數清單 (程式精算，目前持有 ${ep.totalSharesText}，請嚴格引用以下數字，禁止自行估算股數)】：`,
              `- 一般逢高停利/再平衡減碼 (${ep.generalReducePct}%)：限「現價/收盤價 >= ${fmtOptP(ep.generalReduceMinPrice)} (昨收) 以上」賣出 ${ep.sellGeneralText}（賣出後剩餘 ${ep.remainAfterGeneralText}）${ep.generalReduceRefHighPrice ? `；過熱壓力參考布林上軌 >= ${fmtOptP(ep.generalReduceRefHighPrice)}` : ''}。`,
              ...(isThemeSatellite ? [
                `- 停利第一層 (+20% 啟動價 ${fmtOptP(rc.trailingTier1ArmPrice)})：啟動後當「收盤價/現價 <= ${fmtOptP(trailingTier1ReducePrice)}」賣出 ${ep.sellTier1Text} (25%，剩餘 ${ep.remainAfterTier1Text})${rc.tier1AlreadyDone ? '【本波段已執行，勿重複觸發】' : ''}。`
              ] : []),
              `- 停利第二層 (+35% 啟動價 ${fmtOptP(rc.trailingArmPrice)})：啟動後當「收盤價/現價 <= ${fmtOptP(trailingReducePrice)}」賣出 ${ep.sellTier2Text} (50%，剩餘 ${ep.remainAfterTier2Text})${rc.tier2AlreadyDone ? '【本波段已執行，勿重複觸發】' : ''}。`,
              `- 停利第三層 (+35% 啟動價 ${fmtOptP(rc.trailingArmPrice)})：啟動後當「收盤價/現價 <= ${fmtOptP(trailingExitAllPrice)}」賣出全部 ${ep.sellAllText} (100% 全數出清)。`,
              ...(isThemeSatellite ? [
                `- ATR 動態通道停損 (${rc.atrStopMultiplier}×ATR20)：未進鎖利層前，當「收盤價/現價 <= ${fmtOptP(ep.activeAtrTriggerPrice)} (${ep.activeAtrReason})」賣出全部 ${ep.sellAllText} (100% 全數出清)。`,
                `- 硬停損/波段崩壞：當「收盤價 <= ${fmtOptP(ep.hardStopEffectivePrice)} (成本${hardStopThreshold}%=${fmtOptP(ep.hardStopPrice)} 且破MA60=${fmtOptP(latest.MA60)})」或「收盤價 <= ${fmtOptP(ep.drawdown20EffectivePrice)} (60日高點-20%=${fmtOptP(ep.drawdown20Price)} 且破MA60)」時，賣出全部 ${ep.sellAllText} (100% 全數出清)。`
              ] : []),
              `※ 輸出規範：若給出 REDUCE 或 SELL_ALL，[SUMMARY] 與 [DETAIL] 必須明確寫出「收盤價/現價 >= 或 <= 某價位賣出多少股（及剩餘股數）」；即使建議 HOLD/ADD，亦請於 [DETAIL] 列出上述停利/停損價位與對應股數。`
            ].join('\n');
      const rightSideRulePrompt = `【右側確認 (全標的適用)】：
- 規則：近日跌幅達標(-${adjustedTiers[0]}%)後，首次出現「單日不破前低且收紅 K」或「站上 MA5」。
- 目前狀態：${rightSide.status === 'CONFIRMED_BUY' ? `✅ 今日首次觸發右側確認買進！(波段觸發日=${rightSide.triggerDate}、確認訊號=${rightSide.confirmReasons.join(' + ')})` : rightSide.status === 'WAITING' ? `⏳ 近日跌幅已達標(${rightSide.triggerDate}，回撤${rightSide.triggerDrawdownPct.toFixed(2)}%)，尚未出現首次不破底收紅 K 或站上 MA5，嚴禁提前左側接刀` : rightSide.status === 'ALREADY_TRIGGERED' ? `ℹ️ 本波首次右側訊號已於 ${rightSide.firstConfirmDate} 出現過，今日非首次訊號，避免重複追價` : `一般觀察中 (距近60日高點回撤 ${rightSide.currentDrawdownPct.toFixed(2)}%，未達 S1 -${adjustedTiers[0]}%)`}。`;
      const yieldRocPrompt = `【殖利率動量變化率 (Yield Momentum ROC)】：
- 規則：10Y 美債近 5 日急升 > +25 bps 時鎖定「暫緩加碼」；客觀「斜率走平」解鎖條件為近 5 日 ROC 回落至 <= +10 bps 或轉負。
- 目前狀態：${regime.isYieldRocPaused ? `🚫 暫緩加碼鎖定中 (${regime.yieldRocStatusText})` : `✅ 允許正常評估 (${regime.yieldRocStatusText})`}。`;
      const spreadCompensationPrompt = `【動態利差補償濾網 (${profileMeta.label})】：
- 利差情境：${regime.spreadRegimeLabel} (10Y-2Y利差=${regime.spreadVal != null ? regime.spreadVal.toFixed(2) + '%' : '--'}、5日利差變化=${regime.spreadDelta5dBps != null ? (regime.spreadDelta5dBps >= 0 ? '+' : '') + regime.spreadDelta5dBps.toFixed(1) + 'bps' : '--'}、10Y 5日ROC=${regime.roc5dBps != null ? (regime.roc5dBps >= 0 ? '+' : '') + regime.roc5dBps.toFixed(1) + 'bps' : '--'})。
- 股票牛陡額外濾網：就業濾網(失業率<4.5%且未觸發薩姆規則)=${regime.unrateVal != null ? regime.unrateVal.toFixed(1) + '%' : '--'}/薩姆=${regime.sahmValue != null ? regime.sahmValue.toFixed(2) : '--'}(${regime.jobFilterPass ? '通過' : '未過'})｜波動濾網(VIX自20日高點回落>=10%)=${regime.vixRetreatPct != null ? regime.vixRetreatPct.toFixed(1) + '%' : '--'}(${regime.vixRetreatPass ? '通過' : '未過'})。
- 本標的適用調整：${sizingReason}；金字塔實際間距 S1:-${adjustedTiers[0]}% / S2:-${adjustedTiers[1]}% / S3:-${adjustedTiers[2]}%；建議加碼權重=${sizingWeight.toFixed(2)}x。`;
      const freezeRulePrompt = isAddOnFrozen
        ? `【高利率破季線凍結加碼防線已啟動】：目前 10年期美債殖利率=${rc.us10YVal.toFixed(2)}% (> 4.5%) 且標的跌破季線 MA60，系統全面凍結「加碼1」與「加碼2」機制，嚴禁輸出 ADD_BONUS 與 ADD_ALL！`
        : `【高利率加碼凍結監控】：目前 10年期美債殖利率=${rc.us10YVal !== null ? rc.us10YVal.toFixed(2) + '%' : '無數據'}、季線狀態=${belowMA60 ? '跌破MA60' : '站穩MA60'}。`;
      const trailingRuleText = isThemeSatellite
        ? `【主題型衛星三層動態鎖利與 ATR 停損】：
- ATR 動態波幅通道停損：20日 ATR 倍數 (${rc.atrStopMultiplier}×ATR20｜${isHighRateEnv ? '高利率縮窄' : '常態'})，未達鎖利層前跌破成本停損價(${atrEntryStopPrice != null ? formatPrice(atrEntryStopPrice) : '--'})強制 SELL_ALL。
- 第一層鎖利 (+20% 啟動)：波段曾獲利 >= +20% 時，高 Beta 衛星回撤達 max(8%, 2×ATR%) = ${tier1DrawdownThreshold.toFixed(2)}% (${formatPrice(trailingTier1ReducePrice)}) 強制減碼 25% (REDUCE)${tier1AlreadyDone ? '【本波段已執行，勿重複觸發】' : ''}。
- 第二層鎖利 (+35% 啟動)：回撤達 12% (${formatPrice(trailingReducePrice)}) 強制減碼 50% (REDUCE)${tier2AlreadyDone ? '【本波段已執行，勿重複觸發】' : ''}。
- 第三層鎖利 (+35% 啟動)：回撤達 18% (${formatPrice(trailingExitAllPrice)}) 強制全數出清 (SELL_ALL)。
以上皆豁免當日下跌禁賣限制！`
        : `【階梯式移動鎖利 (Trailing Stop)】：當波段未實現獲利曾達 +35% 以上，自波段最高價回撤達 12% (${formatPrice(trailingReducePrice)}) 強制啟動第一道 50% 減碼 (REDUCE)${tier2AlreadyDone ? '【本波段已執行，勿重複觸發】' : ''}；回撤達 18% (${formatPrice(trailingExitAllPrice)}) 強制全數出清 (SELL_ALL)，不再苦候跌破季線且豁免當日下跌禁賣限制！`;
            const exitRules = !hasPosition
        ? `【空手觀察規範】：目前無剩餘持股（已出清歸零${lastClearedDate ? `於 ${lastClearedDate}` : ''}），嚴禁輸出 REDUCE 或 SELL_ALL，僅評估是否達重新建倉買點。`
        : rc.isBondCore
          ? `【債券型核心方案 B：兩段式鎖利減碼＋保留核心領息底倉 (${rc.isLongBond ? '長天期債' : '中短天期/一般債'})】：
- 永不因移動鎖利而 100% 清倉 (禁止輸出 SELL_ALL)，兩段減碼完成後永遠保留約 32.5% 核心領息與股災避險底倉。
- 第一道鎖利 (+${rc.bondTrailingArmPct}% 啟動)：自波段最高價回撤達 ${rc.bondTier1DrawdownPct}% (<= ${fmtOptP(rc.bondTier1ReducePrice)}) 強制減碼 35% (賣出 ${ep.sellTier1Text})${tier1AlreadyDone ? '【本波段已執行，勿重複觸發】' : ''}。
- 第二道鎖利 (+${rc.bondTrailingArmPct}% 啟動)：自波段最高價回撤達 ${rc.bondTier2DrawdownPct}% (<= ${fmtOptP(rc.bondTier2ReducePrice)}) 強制減碼剩餘部位 50% (賣出 ${ep.sellTier2Text}，保留底倉 ${ep.remainAfterTier2Text})${tier2AlreadyDone ? '【本波段已執行，進入底倉保護】' : ''}。以上皆豁免當日下跌禁賣限制！
- 低利率輪動與一般逢高減碼 (20% / ${ep.sellGeneralText})：當「未實現報酬 >= +${rc.bondGeneralRoiPct}% 且 (RSI>72 或 月線正乖離>+${rc.bondGeneralBiasPct}% 或 ETF溢價>+${rc.bondGeneralPremPct}%)」或「10Y美債殖利率 < 3.5% (${rc.isBondYieldLow ? '目前已觸發低利率警戒！' : '目前正常'}) 且有獲利」且今日未跌(現價>=昨收)時，輸出 REDUCE 20% 輪動回股票核心。`
          : isCore
            ? `${trailingRuleText}\n【核心資產出場紀律】：除觸發上述階梯式移動鎖利(-18%全數出清)外，原則上僅減碼再平衡、禁止任意出清。僅當「未實現報酬率>=+30% 且 (RSI>75 或 月線正乖離>+10% 或 總經紅燈過熱)」或「跌破季線MA60且總經衰退」且今日未跌(現價>=昨收)時，才可輸出 REDUCE 部分減碼。`
            : `${trailingRuleText}\n【主題型衛星出場紀律】：嚴守 ATR 通道停損、分層鎖利與硬停損！${isHighRateEnv ? '（高利率環境 10Y > 4.5%，硬停損門檻已由 -15% 縮窄至 -12%）' : '（常態硬停損門檻 -15%）'}`;
      let keyMetrics = "";
      if (assetType === 'ETF' || assetType === 'BOND_ETF') keyMetrics += `\n- 淨值: ${etfData?.nav ? etfData.nav : '無'}`;
      if (assetType === 'BOND' || assetType === 'BOND_ETF' || (assetType === 'ETF' && etfData?.yield)) keyMetrics += `\n- 殖利率: ${etfData?.yield ? (etfData.yield < 1 ? etfData.yield*100 : etfData.yield).toFixed(2)+'%' : '無'}`;
      if (assetType === 'BOND' || assetType === 'BOND_ETF' || isUsAsset(symbol)) keyMetrics += `\n- 基準殖利率: ${benchmarkYield || '無'}`;
	  const allowSellAll = hasPosition && !rc.isBondCore && (!isCore || isTrailingStopArmed);
      const allowReduce = hasPosition;
      const addBlockedByMacro = isAddOnFrozen || regime.isYieldRocPaused;

      const buildAllowedList = (buyTokens) => {
        const out = [...buyTokens];
        if (allowReduce) out.push('REDUCE');
        if (allowSellAll) out.push('SELL_ALL');
        out.push('HOLD');
        return out.join('/');
      };

      const noBuyAllowedSignals = buildAllowedList([]);
      let dcaStrategy = "";
      let signalRules = "";
      let allowedSignals = buildAllowedList(['ADD_ALL', 'ADD_BASIC', 'ADD_BONUS']);
      let restrictAddAll = false;
      let addOnConstraint = `\n加碼鐵律：當月已加碼 ${addOnCountThisMonth} 次 (上限2次)，當月最高買價 ${maxPriceThisMonth > 0 ? maxPriceThisMonth.toFixed(2) : '無'}。若現價大於當月最高買價，或加碼次數已達2次，絕對禁止加碼(僅能輸出${noBuyAllowedSignals})。`;

      if (isDCA && hasBoughtThisMonth) {
        restrictAddAll = true;
        allowedSignals = (addBlockedByMacro || isRightSideWaiting)
          ? buildAllowedList([])
          : buildAllowedList(['ADD_BONUS']);
        dcaStrategy = addBlockedByMacro
          ? `3. 【定期定額 (本月已扣款｜風控暫緩/凍結加碼)】`
          : isRightSideWaiting
            ? `3. 【定期定額 (本月已扣款｜待買狀態等待右側確認)】`
            : `3. 【定期定額 (本月已扣款)】：評估加碼條件(${ADDON_LABELS[settings.addon]||'無'}, ${ADDON_LABELS[settings.addon2]||'無'})與右側確認/出場紀律。`;
        signalRules = `【絕對強制規則】嚴格限制只能輸出以下之一：${allowedSignals}。`;
      } else if (isDCA) {
        if (addBlockedByMacro || isRightSideWaiting) {
          allowedSignals = buildAllowedList(['ADD_BASIC']);
          dcaStrategy = `3. 【定期定額 (${isWatchlistOnly ? '觀察建倉｜加碼受限' : '尋找買點｜加碼受限'}：${isAddOnFrozen ? '高利率破季線' : regime.isYieldRocPaused ? '殖利率ROC急升' : '待右側確認'})】`;
          signalRules = `【加碼受限規則】嚴格限制只能輸出以下之一：${allowedSignals}。禁止輸出 ADD_ALL 或 ADD_BONUS。`;
        } else {
          allowedSignals = buildAllowedList(['ADD_ALL', 'ADD_BASIC', 'ADD_BONUS']);
          dcaStrategy = `3. 【定期定額 (${isWatchlistOnly ? '觀察建倉評估' : '尋找買點'})】：月底強制扣款判斷: ${isLastTradingDay?'是':'否'}。`;
          signalRules = `燈號規則：\n${allowSellAll ? '- SELL_ALL (衛星ATR/硬停損/破季線崩壞，或移動鎖利回撤18%全數出清)\n' : ''}${allowReduce ? '- REDUCE (達減碼標準，或主題衛星+20%鎖利減25% / +35%鎖利減50%)\n' : ''}- ADD_ALL / ADD_BASIC / ADD_BONUS (一般需現價<昨收；若已達右側確認買進則豁免)\n- HOLD (其他或遭鐵律阻擋)`;
        }
      } else {
        restrictAddAll = true;
        allowedSignals = (addBlockedByMacro || isRightSideWaiting)
          ? buildAllowedList([])
          : buildAllowedList(['ADD_BONUS']);
        dcaStrategy = `3. 【單筆投入 (${isWatchlistOnly ? '觀察建倉評估' : '波段操作'})】：純粹依據加碼條件(${ADDON_LABELS[settings.addon]||'無'}, ${ADDON_LABELS[settings.addon2]||'無'})、右側確認與出場紀律尋找買賣點。`;
        signalRules = `【單筆投入規則】嚴格限制只能輸出以下之一：${allowedSignals}。`;
      }
      const startDate = data[0]?.date || '未知';
      const endDate = latest.date;
      const timeframeMap = { '1y_1d': '1年日線', '5y_1wk': '5年週線', '10y_1mo': '10年月線' };
      const periodStr = `${timeframeMap[timeframe] || timeframe} (${startDate} 至 ${endDate})`;
      const strategyDesc = `${classLabel} / ${isDCA ? '定期定額' : '單筆投入'} / 加碼1:${ADDON_LABELS[settings.addon] || '無'} / 加碼2:${ADDON_LABELS[settings.addon2] || '無'}`;
      const macroContextStr = formatMacroPromptText(macroData);
      const dashboardAdvice = evaluateMacroAdvice(macroData, us10YVal);
      const dashboardRulePrompt = `【目前財經景氣指標儀表板判讀與決策連動規則】：
- 儀表板定位：「${dashboardAdvice.positionLabel}」（警示燈號統計：${dashboardAdvice.redCount}紅 ${dashboardAdvice.yellowCount}黃｜${dashboardAdvice.beaconSummary}）
- 儀表板策略提示：「${dashboardAdvice.strategyTip}」
- 決策連動規範：
  1. 基礎投資 (ADD_BASIC)：核心維持紀律；紅燈>=2時衛星須確認布林下緣/KD超賣才買。
  2. 加碼投資 (ADD_BONUS/ADD_ALL)：紅燈>=2時保留現金優先；寬鬆復甦/穩健擴張時積極分批。
  3. 減碼投資 (REDUCE)：紅燈>=2時衛星獲利>=+15%轉弱即可提前減碼；紅燈=0避免輕易賣飛。`;
      const volFilterPrompt = volFilter.isHighVol
        ? `【動態波動度濾網已啟動】：VIX=${volFilter.vixVal.toFixed(2)} > 25，基準間距擴大 1.5 倍（結合利差補償綜合 ${effectiveMultiplier.toFixed(1)}x，S1:-${adjustedTiers[0]}%/S2:-${adjustedTiers[1]}%/S3:-${adjustedTiers[2]}%）。`
        : `【動態波動度濾網】：VIX=${volFilter.vixVal !== null ? volFilter.vixVal.toFixed(2) : '無'} <= 25（結合利差補償綜合 ${effectiveMultiplier.toFixed(1)}x，S1:-${adjustedTiers[0]}%/S2:-${adjustedTiers[1]}%/S3:-${adjustedTiers[2]}%）。`;
      const priceRuleNote = isRightSideConfirmedBuy
        ? `鐵律：目前【右側確認買進觸發】，豁免「現價>=昨收禁買」限制！`
        : `鐵律：現價>=昨收絕對禁買(${noBuyAllowedSignals})；現價<昨收絕對禁賣(HOLD/ADD，觸及ATR停損/硬停損/移動鎖利除外)。`;
      let prompt = "";
      if (customAnalysisType === 'STRATEGY_BACKTEST') {
        prompt = `角色：量化策略研究員與專業分析師。
請執行【回測交易策略】：評估［${strategyDesc}］在［${symbol} (${stockName})］於［${periodStr}］內的表現（計算交易次數、勝率、平均獲利/虧損、最大回撤、獲利因子及不同利差/波動環境下之失效情境）。
當前最新技術面、持倉與總經環境參考：
最新K線日期:${dataDate} 昨收:${formatPrice(prevClose)} 現價:${formatPrice(currentPrice)}
${holdingContext}
${exitExecutionPrompt}
數據：${keyMetrics}
${macroContextStr}
${dashboardRulePrompt}
${volFilterPrompt}
${yieldRocPrompt}
${spreadCompensationPrompt}
${rightSideRulePrompt}
${freezeRulePrompt}
${exitRules}
指標：MA5=${latest.MA5?formatPrice(latest.MA5):'-'}, MA20=${latest.MA20?formatPrice(latest.MA20):'-'}, MA60=${latest.MA60?formatPrice(latest.MA60):'-'}, ATR20=${atr20?formatPrice(atr20):'-'}, KD(${latest.K?formatPrice(latest.K):'-'},${latest.D?formatPrice(latest.D):'-'}), MACD=${latest.OSC?formatPrice(latest.OSC):'-'}, RSI=${latest.RSI6?formatPrice(latest.RSI6):'-'}, 布林下=${latest.BBL?formatPrice(latest.BBL):'-'}
${priceRuleNote}${addOnConstraint}
${signalRules}
嚴格格式輸出(無Markdown)：
[SUMMARY] (60字策略回測簡評與當下建議；若建議 REDUCE 或 SELL_ALL，必須明確寫出「收盤價/現價 >= 或 <= 某價位賣出多少股」)
[DETAIL] (詳細回測分析報告，須說明總經濾網、右側確認狀態，並單獨列出「停利/停損明確賣出價位條件與賣出股數」)
[SIGNAL] (僅輸出 ${allowedSignals} 之一)`;
      } else {
        prompt = `角色：專業股票研究與技術分析師。深度分析 ${symbol}(${stockName})(${assetType} / ${profileMeta.label})。
請綜合以下三大核心維度產出【綜合趨勢分析】：
【維度 1：技術面、籌碼與操作策略】
投資定位：${classLabel}。模式：${dcaStrategy}
最新K線日期:${dataDate} 昨收:${formatPrice(prevClose)} 現價:${formatPrice(currentPrice)}
${holdingContext}
${exitExecutionPrompt}
數據：${keyMetrics}
${macroContextStr}
${dashboardRulePrompt}
${volFilterPrompt}
${yieldRocPrompt}
${spreadCompensationPrompt}
${rightSideRulePrompt}
${freezeRulePrompt}
${exitRules}
指標：MA5=${latest.MA5?formatPrice(latest.MA5):'-'}, MA20=${latest.MA20?formatPrice(latest.MA20):'-'}, MA60=${latest.MA60?formatPrice(latest.MA60):'-'}, ATR20=${atr20?formatPrice(atr20):'-'}, KD(${latest.K?formatPrice(latest.K):'-'},${latest.D?formatPrice(latest.D):'-'}), MACD=${latest.OSC?formatPrice(latest.OSC):'-'}, RSI=${latest.RSI6?formatPrice(latest.RSI6):'-'}, 布林下=${latest.BBL?formatPrice(latest.BBL):'-'}
${priceRuleNote}${addOnConstraint}
濾網：1.大波動(MACD綠柱收斂/DIF金叉) 2.小波動(布林下緣) 3.大盤ETF(KD<20) 4.科技ETF(折價/RSI<30) 5.債券ETF(殖利率創高)。
策略要求：請明確說明「${profileMeta.label}」專屬策略（右側確認狀態、10Y美債ROC斜率解鎖、動態利差補償熊陡/牛陡與就業/波動濾網、主題衛星ATR停損與分層鎖利）及「景氣儀表板定位」如何影響本次決策，並提供【預估加碼目標價/權重】與【減碼/停損/移動鎖利防線價】。
【維度 2：看懂市場正在定價什麼】
分析［${symbol} (${stockName}) / ${category}］最新財報、財測、估值、競爭地位與總經定價；整理 3 個利多催化因素與 3 個最大風險。
【維度 3：把新聞轉化為市場影響】
整理近期影響［${symbol} (${stockName}) / ${category}］的重要新聞（發生什麼事、為何關注、短/長期影響、影響財務指標、隱含假設）。
${signalRules}
嚴格格式輸出(無Markdown)：
[SUMMARY] (60字綜合趨勢簡評，點出景氣儀表板、ROC/利差與右側確認影響；若建議 REDUCE 或 SELL_ALL，必須明確寫出「收盤價/現價 >= 或 <= 某價位賣出多少股」)
[DETAIL] (包含上述三大維度的完整詳細分析報告，並單獨列明「停利/停損明確賣出價位條件(以上或以下)與建議賣出股數」)
[SIGNAL] (僅輸出 ${allowedSignals} 之一)`;
      }
      try {
        const MAX_VOTES = 3; let results = [];
        for (let i = 1; i <= MAX_VOTES; i++) {
          if (activeHistorySymbolRef.current === symbol) setAiProgressMsg(`AI 委員會投票中... (第 ${i}/${MAX_VOTES} 次)`);
          try {
            if (signal.aborted) throw new Error('AbortError: 手動中止');
            const { text, model } = await callGeminiWithFallback(prompt, 0.5, signal);
            const summaryMatch = text.match(/\[SUMMARY\]\s*([\s\S]*?)\s*(?=\[DETAIL\]|$)/i);
            const detailMatch = text.match(/\[DETAIL\]\s*([\s\S]*?)\s*(?=\[SIGNAL\]|$)/i);
            const signalMatch = text.match(/\[SIGNAL\]\s*[:：\-]?\s*(ADD_ALL|ADD_BASIC|ADD_BONUS|SELL_ALL|REDUCE|HOLD)/i);
            results.push({ summary: summaryMatch ? String(summaryMatch[1]).trim().replace(/[`*#]/g, '').replace(/\n/g, ' ') : "分析完成", detail: detailMatch ? String(detailMatch[1]).trim() : String(text), signal: signalMatch ? String(signalMatch[1]).toUpperCase() : 'HOLD', model });
          } catch (e) {
            if (String(e.message).includes('AbortError')) throw e;
          }
        }
        if (results.length === 0) throw new Error("所有 AI 分析投票皆失敗");
        let signalCounts = {}; let maxCount = 0; let majoritySignal = 'HOLD';
        results.forEach(r => { signalCounts[r.signal] = (signalCounts[r.signal] || 0) + 1; });
        Object.keys(signalCounts).forEach(sig => { if (signalCounts[sig] > maxCount) { maxCount = signalCounts[sig]; majoritySignal = sig; } });
        const finalResult = results.find(r => r.signal === majoritySignal) || results[0];
        const blockAddByPrice = currentPrice >= prevClose && !isRightSideConfirmedBuy;
        const blockReduceByPrice = currentPrice < prevClose;
        const blockAddByRule = (addOnCountThisMonth >= 2) || (maxPriceThisMonth > 0 && currentPrice > maxPriceThisMonth);
        let hasExplicitExitDirective = false;
		if (!rc.hasPosition && (finalResult.signal === 'REDUCE' || finalResult.signal === 'SELL_ALL')) {
            finalResult.signal = 'HOLD';
            finalResult.summary = "【系統防呆攔截】目前無剩餘持股(已出清歸零)，攔截賣出訊號轉為空手觀望。 " + finalResult.summary;
            majoritySignal = 'HOLD';
        } else if (isTrailingStopExitAll) {
            finalResult.signal = 'SELL_ALL';
            hasExplicitExitDirective = true;
            finalResult.summary = `【停利出清指令｜收盤價/現價 <= ${fmtOptP(trailingExitAllPrice)} 賣出全部 ${ep.sellAllText} (100%)】波段最高曾賺 +${peakRoiPct.toFixed(1)}%(>=35%)，自高點(${fmtOptP(wavePeakPrice)})回撤 ${Math.abs(waveDrawdownPct).toFixed(1)}%(>=18%)，觸發階梯鎖利第三層！ ` + finalResult.summary;
            majoritySignal = 'SELL_ALL';
        } else if (isEmergencyExit) {
            finalResult.signal = 'SELL_ALL';
            hasExplicitExitDirective = true;
            finalResult.summary = `【停損出清指令｜收盤價 <= ${fmtOptP(ep.activeEmergencyTriggerPrice)} (${ep.activeEmergencyReason}) 賣出全部 ${ep.sellAllText} (100%)】衛星資產觸及強制停損防線！ ` + finalResult.summary;
            majoritySignal = 'SELL_ALL';
        } else if (isAtrStopTriggered) {
            finalResult.signal = 'SELL_ALL';
            hasExplicitExitDirective = true;
            finalResult.summary = `【ATR停損出清指令｜收盤價/現價 <= ${fmtOptP(ep.activeAtrTriggerPrice)} (${rc.atrStopMultiplier}×ATR20) 賣出全部 ${ep.sellAllText} (100%)】主題衛星跌破20日ATR動態波幅通道！ ` + finalResult.summary;
            majoritySignal = 'SELL_ALL';
		} else if (rc.isBondTrailingReduceTier2) {
            finalResult.signal = 'REDUCE';
            hasExplicitExitDirective = true;
            finalResult.summary = `【債券第二道鎖利減碼｜收盤價/現價 <= ${fmtOptP(rc.bondTier2ReducePrice)} 賣出剩餘50% ${ep.sellTier2Text}（保留核心領息底倉 ${ep.remainAfterTier2Text}）】${rc.isLongBond ? '長天期' : '中短天期'}債波段最高曾賺 +${peakRoiPct.toFixed(1)}%(>=${rc.bondTrailingArmPct}%)，自高點(${fmtOptP(wavePeakPrice)})回撤 ${Math.abs(waveDrawdownPct).toFixed(1)}%(>=${rc.bondTier2DrawdownPct}%)！ ` + finalResult.summary;
            majoritySignal = 'REDUCE';
        } else if (rc.isBondTrailingReduceTier1) {
            finalResult.signal = 'REDUCE';
            hasExplicitExitDirective = true;
            finalResult.summary = `【債券第一道鎖利減碼｜收盤價/現價 <= ${fmtOptP(rc.bondTier1ReducePrice)} 賣出35% ${ep.sellTier1Text}（剩餘 ${ep.remainAfterTier1Text}）】${rc.isLongBond ? '長天期' : '中短天期'}債波段最高曾賺 +${peakRoiPct.toFixed(1)}%(>=${rc.bondTrailingArmPct}%)，自高點(${fmtOptP(wavePeakPrice)})回撤 ${Math.abs(waveDrawdownPct).toFixed(1)}%(>=${rc.bondTier1DrawdownPct}%)！ ` + finalResult.summary;
            majoritySignal = 'REDUCE';
        } else if (isTrailingStopReduce50) {
            finalResult.signal = 'REDUCE';
            hasExplicitExitDirective = true;
            finalResult.summary = `【停利減碼指令｜收盤價/現價 <= ${fmtOptP(trailingReducePrice)} 賣出 ${ep.sellTier2Text} (50%，剩餘 ${ep.remainAfterTier2Text})】波段最高曾賺 +${peakRoiPct.toFixed(1)}%(>=35%)，自高點(${fmtOptP(wavePeakPrice)})回撤 ${Math.abs(waveDrawdownPct).toFixed(1)}%(>=12%)，觸發階梯鎖利第二層！ ` + finalResult.summary;
            majoritySignal = 'REDUCE';
        } else if (isTrailingStopReduce25) {
            finalResult.signal = 'REDUCE';
            hasExplicitExitDirective = true;
            finalResult.summary = `【停利減碼指令｜收盤價/現價 <= ${fmtOptP(trailingTier1ReducePrice)} 賣出 ${ep.sellTier1Text} (25%，剩餘 ${ep.remainAfterTier1Text})】主題衛星波段最高曾賺 +${peakRoiPct.toFixed(1)}%(>=20%)，回撤 ${Math.abs(waveDrawdownPct).toFixed(1)}%(>=max(8%,2×ATR%)=${tier1DrawdownThreshold.toFixed(1)}%)，觸發第一層動態鎖利！ ` + finalResult.summary;
            majoritySignal = 'REDUCE';
        } else if (isCore && finalResult.signal === 'SELL_ALL') {
            if (blockReduceByPrice) {
                finalResult.signal = 'HOLD';
                finalResult.summary = (rc.isBondCore
                  ? "【系統防呆攔截】債券型核心採保留核心領息底倉策略不出清，且現價低於昨收，暫緩減碼觀望。 "
                  : "【系統防呆攔截】核心資產未觸發移動鎖利不出清且現價低於昨收，暫緩減碼觀望。 ") + finalResult.summary;
                majoritySignal = 'HOLD';
            } else {
                finalResult.signal = 'REDUCE';
                hasExplicitExitDirective = true;
                finalResult.summary = `【逢高減碼指令｜現價/收盤價 >= ${fmtOptP(prevClose)} 以上賣出 ${ep.sellGeneralText} (${ep.generalReducePct}%，剩餘 ${ep.remainAfterGeneralText})】${rc.isBondCore ? '債券型核心採留底輪動策略不出清，降級為部分減碼。 ' : '核心資產未觸發移動鎖利原則不出清，降級為部分減碼。 '}` + finalResult.summary;
                majoritySignal = 'REDUCE';
            }
        } else if (blockReduceByPrice && (finalResult.signal === 'REDUCE' || finalResult.signal === 'SELL_ALL')) {
            finalResult.signal = 'HOLD';
            finalResult.summary = "【系統防呆攔截】現價低於昨收且未達停損/移動鎖利，遵守不殺低原則暫緩賣出。 " + finalResult.summary;
            majoritySignal = 'HOLD';
        } else if (regime.isYieldRocPaused && (finalResult.signal === 'ADD_ALL' || finalResult.signal === 'ADD_BONUS')) {
            if (!restrictAddAll && finalResult.signal === 'ADD_ALL' && !blockAddByPrice) {
                finalResult.signal = 'ADD_BASIC';
                finalResult.summary = `【殖利率ROC暫緩加碼】10Y美債5日ROC=${regime.roc5dBps !== null ? (regime.roc5dBps >= 0 ? '+' : '') + regime.roc5dBps.toFixed(1) + 'bps' : '--'} (需回落<=+10bps走平解鎖)，暫緩加碼僅保留基礎扣款。 ` + finalResult.summary;
                majoritySignal = 'ADD_BASIC';
            } else {
                finalResult.signal = 'HOLD';
                finalResult.summary = `【殖利率ROC暫緩加碼】${regime.yieldRocStatusText}，強制觀望避免接刀。 ` + finalResult.summary;
                majoritySignal = 'HOLD';
            }
        } else if (isAddOnFrozen && (finalResult.signal === 'ADD_ALL' || finalResult.signal === 'ADD_BONUS')) {
            if (!restrictAddAll && finalResult.signal === 'ADD_ALL' && !blockAddByPrice) {
                finalResult.signal = 'ADD_BASIC';
                finalResult.summary = `【系統風控凍結加碼】10Y美債(${rc.us10YVal.toFixed(2)}%)>4.5%且破MA60，凍結加碼1/2，僅保留基礎定期定額。 ` + finalResult.summary;
                majoritySignal = 'ADD_BASIC';
            } else {
                finalResult.signal = 'HOLD';
                finalResult.summary = `【系統風控凍結加碼】10Y美債(${rc.us10YVal.toFixed(2)}%)>4.5%且破MA60，已全面凍結加碼1/2，強制觀望。 ` + finalResult.summary;
                majoritySignal = 'HOLD';
            }
        } else if (isRightSideWaiting && (finalResult.signal === 'ADD_ALL' || finalResult.signal === 'ADD_BONUS')) {
            if (!restrictAddAll && finalResult.signal === 'ADD_ALL' && !blockAddByPrice) {
                finalResult.signal = 'ADD_BASIC';
                finalResult.summary = `【右側確認等待中】跌幅已達標開啟待買狀態，尚未站上MA5或不破前低收紅K，暫緩加碼僅保留基礎扣款。 ` + finalResult.summary;
                majoritySignal = 'ADD_BASIC';
            } else {
                finalResult.signal = 'HOLD';
                finalResult.summary = `【右側確認等待中】待買狀態開啟(${rightSide.triggerDate})，等待首次站上MA5或不破前低收紅K才執行買進。 ` + finalResult.summary;
                majoritySignal = 'HOLD';
            }
        } else if (blockAddByPrice && finalResult.signal.includes('ADD')) {
            finalResult.signal = 'HOLD';
            finalResult.summary = "【系統防呆攔截】現價未低於昨收且尚未達右側確認買進條件，強制禁買觀望。 " + finalResult.summary;
            majoritySignal = 'HOLD';
        } else if (blockAddByRule && finalResult.signal.includes('ADD')) {
            finalResult.signal = 'HOLD';
            finalResult.summary = "【系統防呆攔截】觸發當月加碼鐵律(次數或買價上限)，強制觀望。 " + finalResult.summary;
            majoritySignal = 'HOLD';
        } else if (restrictAddAll && (finalResult.signal === 'ADD_ALL' || finalResult.signal === 'ADD_BASIC')) {
            if (isAddOnFrozen || regime.isYieldRocPaused || isRightSideWaiting) {
                finalResult.signal = 'HOLD';
                finalResult.summary = "【系統防呆攔截】目前處於加碼凍結/ROC暫緩/右側等待狀態，強制觀望。 " + finalResult.summary;
                majoritySignal = 'HOLD';
            } else {
                finalResult.signal = 'ADD_BONUS';
                finalResult.summary = "【系統防呆修正】" + finalResult.summary;
                majoritySignal = 'ADD_BONUS';
            }
        }
		if (!hasExplicitExitDirective && rc.hasPosition) {
          if (finalResult.signal === 'REDUCE') {
            const highRefNote = ep.generalReduceRefHighPrice ? `(強勢壓力參考布林上軌 ${fmtOptP(ep.generalReduceRefHighPrice)})` : '';
            finalResult.summary = `【逢高停利/減碼指令｜現價/收盤價 >= ${fmtOptP(ep.generalReduceMinPrice)} (昨收) 以上賣出 ${ep.sellGeneralText} (${ep.generalReducePct}%，剩餘 ${ep.remainAfterGeneralText})${highRefNote}】` + finalResult.summary;
          } else if (finalResult.signal === 'SELL_ALL') {
            finalResult.summary = `【出清賣出指令｜現價/收盤價 >= ${fmtOptP(ep.generalReduceMinPrice)} (昨收) 以上賣出全部 ${ep.sellAllText} (100%)】` + finalResult.summary;
          }
        }
        if (isRightSideConfirmedBuy && finalResult.signal.includes('ADD')) {
          finalResult.summary = `【右側確認首次買進(${rightSide.confirmReasons.join('/')})｜權重${sizingWeight.toFixed(2)}x】` + finalResult.summary;
          persistRightSideState(symbol, { pendingBuy: false, lastConfirmedDate: dataDate });
        } else if (rightSide.pendingBuy && isRightSideWaiting) {
          persistRightSideState(symbol, {
            pendingBuy: true,
            triggerDate: rightSide.triggerDate,
            triggerPrice: rightSide.triggerPrice,
            triggerDrawdownPct: rightSide.triggerDrawdownPct
          });
        }
		if (isWatchlistOnly) {
          finalResult.summary = `【觀察名單】` + finalResult.summary;
        }
        const modePrefix = customAnalysisType === 'STRATEGY_BACKTEST' ? '【策略回測】' : '';
        const consensusSummary = `${modePrefix}【多數決共識 (${maxCount}/${results.length})】${finalResult.summary}`;
        if (activeHistorySymbolRef.current === symbol && !signal.aborted && aiAnalysisType === customAnalysisType) {
          setAiSummary(consensusSummary); setAiDetail(finalResult.detail); setAiSignals(prev => ({ ...prev, [cacheKey]: majoritySignal }));
          setUsedModel(finalResult.model); setIsDetailExpanded(true); 
        }
        if (!signal.aborted) {
          updateAiCache(cacheKey, { summary: consensusSummary, detail: finalResult.detail, signal: majoritySignal, model: finalResult.model }, dataDate);
		  addLog('ok', 'AI', `${symbol} 分析完成：燈號=${majoritySignal}（模型：${finalResult.model}，多數決 ${maxCount}/${results.length}）`);		  
          if (customAnalysisType !== 'STRATEGY_BACKTEST') {
            await syncReportToSheet(symbol, stockName, majoritySignal, consensusSummary, finalResult.detail);
          }
        }
      } catch (err) { 
        if (activeHistorySymbolRef.current === symbol) {
		  addLog('error', 'AI', `${symbol} 分析失敗：${err.message}`);
          setAiSummary(String(err.message).includes('AbortError') || signal.aborted ? "已手動中斷 AI 分析。" : `分析暫時無法使用: ${err.message}`); 
        }
      } 
    } catch(err) { 
	  addLog('error', 'AI', `${symbol} 分析失敗：${err.message}`);
      if (activeHistorySymbolRef.current === symbol) setAiSummary(`分析發生嚴重錯誤: ${err.message}`); 
    } finally { 
      if (activeHistorySymbolRef.current === symbol) { setIsAiSummarizing(false); setAiProgressMsg(''); }
      delete analysisInProgressRef.current[symbol]; 
    }
  };
  
  const applyExistingReportForSymbol = useCallback((symbol, type) => {
    if (!symbol) return;
    const currentType = type || aiAnalysisType;
    const today = getTodayDate();
    const cache = getAiCache();
    const pureCode = getPureCode(symbol);
    if (currentType === 'STRATEGY_BACKTEST') {
      const cacheKey = `${symbol}_BACKTEST`;
      if (cache[cacheKey] && cache[cacheKey].date === today && (cache[cacheKey].summary || cache[cacheKey].detail)) {
        setAiSummary(String(cache[cacheKey].summary));
        setAiDetail(String(cache[cacheKey].detail));
        if (cache[cacheKey].signal) setAiSignals(prev => ({ ...prev, [cacheKey]: cache[cacheKey].signal }));
        setUsedModel(cache[cacheKey].model); setIsCachedResult(true); setCloudReportTime(null); setIsDetailExpanded(true);
      } else {
        setAiSummary(null); setAiDetail(null); setUsedModel(null); setCloudReportTime(null); setIsCachedResult(false);
      }
    } else {
      const latestCloudReports = cloudReportsRef.current || {};
      const cloudRep = latestCloudReports[symbol] || latestCloudReports[pureCode] || cloudReports[symbol] || cloudReports[pureCode];
      if (cache[symbol] && cache[symbol].date === today && (cache[symbol].summary || cache[symbol].detail)) {
        setAiSummary(String(cache[symbol].summary)); setAiDetail(String(cache[symbol].detail));
        if (cache[symbol].signal) setAiSignals(prev => ({ ...prev, [symbol]: cache[symbol].signal }));
        setUsedModel(cache[symbol].model); setIsCachedResult(true); setCloudReportTime(null); setIsDetailExpanded(true);
      } else if (cloudRep && (cloudRep.summary || cloudRep.detail)) {
        setAiSummary(String(cloudRep.summary)); setAiDetail(String(cloudRep.detail));
        if (cloudRep.signal) setAiSignals(prev => ({ ...prev, [symbol]: cloudRep.signal }));
        setUsedModel('雲端自動排程'); setCloudReportTime(cloudRep.time || '最新'); setIsCachedResult(true); setIsDetailExpanded(true);
      } else {
        setAiSummary(null); setAiDetail(null); setUsedModel(null); setCloudReportTime(null); setIsCachedResult(false);
      }
    }
  }, [cloudReports, aiAnalysisType]);
  useEffect(() => {
    if (selectedHistorySymbol && !isAiSummarizing) applyExistingReportForSymbol(selectedHistorySymbol, aiAnalysisType);
  }, [cloudReports, selectedHistorySymbol, isAiSummarizing, applyExistingReportForSymbol, aiAnalysisType]);
  useEffect(() => {
    const timer = setInterval(() => {
      if (isUiLocked || isAutoBatchRunning || !enableWebAutoAnalysis) return; 
      const now = new Date();
      const h = now.getHours(); const m = now.getMinutes();
      const isMorningRun = (h === 8 && m === 30); const isNoonRun = (h === 12 && m === 0);
      if (isMorningRun || isNoonRun) {
        const todayStr = getTodayDate();
        const runType = isMorningRun ? 'morning' : 'noon';
        const lockKey = `auto_run_${todayStr}_${runType}`;
        if (!localStorage.getItem(lockKey)) { localStorage.setItem(lockKey, 'true'); startAutoBatchAnalysis(runType); }
      }
    }, 60000);
    return () => clearInterval(timer);
  }, [tradableSymbols, isUiLocked, isAutoBatchRunning, enableWebAutoAnalysis]);
  const startAutoBatchAnalysis = async (runType) => {
    if (tradableSymbols.length === 0 || !geminiApiKey) return;
    setIsAutoBatchRunning(true);
    setToast(`🕒 開始執行 ${runType === 'morning' ? '早晨 08:30' : '午間 12:00'} 全自動持股 AI 分析...`);
    try {
      await fetchRealTimePrices(rawData, true);
      for (let i = 0; i < tradableSymbols.length; i++) {
        const symbol = tradableSymbols[i]['標的'];
        const settings = investmentSettings[symbol] || {};
        if (settings.autoAnalyze === false) continue;
        setAutoBatchProgress(`自動分析中 (${i+1}/${tradableSymbols.length}): ${symbol}`);
        try {
          const result = await smartFetch(`https://query1.finance.yahoo.com/v8/finance/chart/${encodeURIComponent(symbol)}?interval=1d&range=1y`, 'json', 8000);
          const chartData = result?.chart?.result?.[0];
          const metaPrevClose = chartData?.meta?.previousClose; 
          if (chartData && chartData.timestamp) {
            const timestamps = chartData.timestamp; const quote = chartData.indicators.quote[0];
            let rawPoints = timestamps.map((ts, idx) => {
              const c = quote.close[idx]; const h = quote.high[idx];
              if (c == null || h == null) return null;
              return {
                date: new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Taipei' }).format(new Date(ts * 1000)),
                close: c, high: h, low: quote.low[idx] ?? c, open: quote.open[idx] ?? c, volume: quote.volume?.[idx] || 0
              };
            }).filter(Boolean);
            rawPoints.sort((a, b) => new Date(a.date) - new Date(b.date));
            await generateFullAnalysis(symbol, processTechnicalData(rawPoints), true, metaPrevClose);
          }
        } catch (e) {}
        if (i < tradableSymbols.length - 1) { setAutoBatchProgress(`等待冷卻，準備分析下一檔...`); await delay(15000); }
      }
      setToast("✅ 全盤自動分析與儲存完成！");
    } catch (e) { setToast("❌ 自動分析中斷發生錯誤"); } finally { setIsAutoBatchRunning(false); setAutoBatchProgress(''); }
  };
  const fetchHistoricalData = async (symbol, tf) => {
    if (!symbol || isCashOrDeposit('', symbol)) return;
    if (activeHistorySymbolRef.current === symbol) { setHistoryLoading(true); setHistoryError(null); setIsAiSummarizing(false); }
    const t0 = performance.now();
    addLog('info', 'HISTORY', `開始抓取 ${symbol} (${tf}) 歷史 K 線...`);
    try {
      let rawPoints = [];
      let metaPrevClose = null;
      let histSource = 'Yahoo';
      let backfilledDates = [];

      // 【第 1 層】優先透過 GAS 雲端 GET_HISTORY（免 CORS + 自動以 TWSE/TPEx 官方資料補齊前一日 K 線）
      const targetGasUrl = (gasWebAppUrl || localStorage.getItem('gas_webapp_url') || '').trim();
      if (targetGasUrl) {
        try {
          const controller = new AbortController();
          const tid = setTimeout(() => controller.abort(), 12000);
          const gasHistUrl = targetGasUrl + (targetGasUrl.includes('?') ? '&' : '?') + `action=GET_HISTORY&symbol=${encodeURIComponent(symbol)}&timeframe=${encodeURIComponent(tf)}&_t=${Date.now()}`;
          const res = await fetch(gasHistUrl, { method: 'GET', credentials: 'omit', cache: 'no-store', redirect: 'follow', signal: controller.signal });
          clearTimeout(tid);
          if (res.ok) {
            const json = await res.json();
            if (json?.status === 'success' && Array.isArray(json.data) && json.data.length > 0) {
              rawPoints = json.data;
              metaPrevClose = json.prevClose ?? null;
              histSource = `GAS(${json.source || 'Yahoo'})`;
              backfilledDates = Array.isArray(json.backfilledDates) ? json.backfilledDates : [];
            }
          }
        } catch (gasErr) {
          addLog('warn', 'HISTORY', `${symbol} GAS GET_HISTORY 失敗，降級前端直抓：${gasErr.message}`);
        }
      }

      // 【第 2 層】前端直抓備援（Yahoo query1 -> query2 容錯解析 + 台股官方月日線補齊）
      if (rawPoints.length === 0) {
        let range = '1y'; let interval = '1d';
        if (tf === '5y_1wk') { range = '5y'; interval = '1wk'; }
        if (tf === '10y_1mo') { range = '10y'; interval = '1mo'; }
        const hosts = ['query1.finance.yahoo.com', 'query2.finance.yahoo.com'];
        let chartData = null;
        for (let hIdx = 0; hIdx < hosts.length; hIdx++) {
          const result = await smartFetch(`https://${hosts[hIdx]}/v8/finance/chart/${encodeURIComponent(symbol)}?interval=${interval}&range=${range}&includePrePost=false&_t=${Date.now()}`, 'json', 8000);
          if (result?.chart?.result?.[0]?.timestamp?.length > 0) {
            chartData = result.chart.result[0];
            histSource = hIdx === 0 ? 'Yahoo-Q1' : 'Yahoo-Q2';
            break;
          }
        }
        if (!chartData) throw new Error('Yahoo 雙主機連線超時或查無圖表數據');

        const timestamps = chartData.timestamp;
        const quote = chartData.indicators?.quote?.[0] || {};
        const adjCloseArr = chartData.indicators?.adjclose?.[0]?.adjclose || [];
        metaPrevClose = chartData.meta?.previousClose ?? null;

        const byDate = {};
        timestamps.forEach((ts, i) => {
          let c = quote.close?.[i];
          if ((c == null || isNaN(c)) && adjCloseArr[i] != null && !isNaN(adjCloseArr[i])) c = adjCloseArr[i];
          if (c == null || isNaN(c) || c <= 0) return;
          const dateStr = new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Taipei' }).format(new Date(ts * 1000));
          const o = (quote.open?.[i] != null && !isNaN(quote.open[i])) ? quote.open[i] : c;
          const h = Math.max((quote.high?.[i] != null && !isNaN(quote.high[i])) ? quote.high[i] : c, o, c);
          const l = Math.min((quote.low?.[i] != null && !isNaN(quote.low[i])) ? quote.low[i] : c, o, c);
          const v = (quote.volume?.[i] != null && !isNaN(quote.volume[i])) ? quote.volume[i] : 0;
          const existing = byDate[dateStr];
          if (!existing || (v > 0 && existing.volume === 0) || (h !== l && existing.high === existing.low)) {
            byDate[dateStr] = { date: dateStr, close: c, high: h, low: l, open: o, volume: v, ts: ts * 1000 };
          }
        });

        // 前端若為台股日線且缺少前一日交易資料，嘗試補抓證交所／櫃買中心官方月資料
        const isTwAsset = symbol.includes('.TW') || symbol.includes('.TWO');
        if (tf === '1y_1d' && isTwAsset) {
          const prevTradeDate = getPreviousTradingDate(twseHolidays);
          if (!byDate[prevTradeDate] || byDate[prevTradeDate].volume === 0) {
            const officialBars = await fetchTwOfficialMonthlyOhlcFrontend(symbol);
            officialBars.forEach(ob => {
              const cur = byDate[ob.date];
              if (!cur || cur.volume === 0 || cur.high === cur.low) {
                byDate[ob.date] = ob;
                if (!cur) backfilledDates.push(ob.date);
              }
            });
            if (backfilledDates.length > 0) histSource += '+官方補齊';
          }
        }
        rawPoints = Object.keys(byDate).sort().map(k => byDate[k]);
      }

      // 【第 3 層】本地 30 日防退化快取合併（防止 Yahoo 偶發吐出缺漏前一日之資料）
      if (tf === '1y_1d' && rawPoints.length > 0) {
        const dateSet = new Set(rawPoints.map(p => p.date));
        const backupBars = getRecentKlinesBackup(symbol);
        const restoredFromCache = [];
        backupBars.forEach(bp => {
          if (bp.date && !dateSet.has(bp.date) && bp.close > 0) {
            rawPoints.push({ ...bp, isRestoredBackup: true });
            dateSet.add(bp.date);
            restoredFromCache.push(bp.date);
          }
        });
        if (restoredFromCache.length > 0) {
          backfilledDates = [...backfilledDates, ...restoredFromCache.map(d => `${d}(快取)`)];
        }
        saveRecentKlinesBackup(symbol, rawPoints);

        // 【第 4 層】prevClose 安全網：若仍缺少前一日交易資料，以昨收補位避免斷層
        const isTwAsset = symbol.includes('.TW') || symbol.includes('.TWO');
        const expectedPrevDate = isTwAsset ? getPreviousTradingDate(twseHolidays) : null;
        const effectivePrevClose = metaPrevClose ?? etfExtraData[symbol]?.prevClose;
        if (expectedPrevDate && !dateSet.has(expectedPrevDate) && effectivePrevClose > 0) {
          const sortedDates = Array.from(dateSet).sort();
          const latestBeforeToday = sortedDates[sortedDates.length - 1] || '';
          if (latestBeforeToday < expectedPrevDate) {
            rawPoints.push({
              date: expectedPrevDate,
              open: effectivePrevClose, high: effectivePrevClose, low: effectivePrevClose, close: effectivePrevClose,
              volume: 0, isPrevClosePatched: true, ts: new Date(`${expectedPrevDate}T05:30:00Z`).getTime()
            });
            backfilledDates.push(`${expectedPrevDate}(昨收補位)`);
          }
        }
      }

      // 套用手動補齊／修正 K 線
      const manualKLines = JSON.parse(localStorage.getItem('investment_manual_klines') || '{}');
      const symbolManualData = manualKLines[symbol] || {};
      Object.keys(symbolManualData).forEach(date => {
        const patchItem = symbolManualData[date];
        const existingIdx = rawPoints.findIndex(p => p.date === date);
        const existingPt = existingIdx >= 0 ? rawPoints[existingIdx] : null;
        const dateTs = new Date(date).getTime() || Date.now();
        if (typeof patchItem === 'object' && patchItem !== null) {
          const c = !isNaN(parseFloat(patchItem.close)) ? parseFloat(patchItem.close) : (existingPt?.close || 0);
          const o = !isNaN(parseFloat(patchItem.open)) ? parseFloat(patchItem.open) : (existingPt?.open ?? c);
          const h = Math.max(!isNaN(parseFloat(patchItem.high)) ? parseFloat(patchItem.high) : (existingPt?.high ?? Math.max(o, c)), o, c);
          const l = Math.min(!isNaN(parseFloat(patchItem.low)) ? parseFloat(patchItem.low) : (existingPt?.low ?? Math.min(o, c)), o, c);
          const v = !isNaN(parseFloat(patchItem.volume)) ? parseFloat(patchItem.volume) : (existingPt?.volume ?? 0);
          const newData = { date, close: c, open: o, high: h, low: l, volume: v, isManual: true, ts: existingPt?.ts || dateTs };
          if (existingIdx >= 0) rawPoints[existingIdx] = { ...existingPt, ...newData }; else rawPoints.push(newData);
        } else {
          const price = parseFloat(patchItem);
          if (!isNaN(price)) {
            if (existingIdx >= 0) rawPoints[existingIdx] = { ...existingPt, close: price, high: Math.max(existingPt.high ?? price, price), low: Math.min(existingPt.low ?? price, price), isManual: true };
            else rawPoints.push({ date, close: price, open: price, high: price, low: price, volume: 0, isManual: true, ts: dateTs });
          }
        }
      });

      rawPoints.sort((a, b) => a.date.localeCompare(b.date));
      const processedData = processTechnicalData(rawPoints);
      const lastDate = processedData[processedData.length - 1]?.date || '無';
      const ms = Math.round(performance.now() - t0);
      addLog(
        backfilledDates.length > 0 ? 'warn' : 'ok',
        'HISTORY',
        `${symbol} (${tf}) 載入 ${processedData.length} 筆，最新日 ${lastDate}，來源 ${histSource} (${ms}ms)${backfilledDates.length > 0 ? `｜已自動補齊：${backfilledDates.join(', ')}` : ''}`
      );

      setHistoricalData(prev => ({ ...prev, [`${symbol}_${tf}`]: processedData }));
      if (activeHistorySymbolRef.current === symbol) { setHistoryLoading(false); applyExistingReportForSymbol(symbol, aiAnalysisType); }
    } catch (err) {
      addLog('error', 'HISTORY', `${symbol} (${tf}) 抓取失敗：${err.message}`);
      if (activeHistorySymbolRef.current === symbol) { setHistoryError(String(err.message)); setIsAiSummarizing(false); }
    } finally {
      if (activeHistorySymbolRef.current === symbol) { setHistoryLoading(false); }
    }
  };
  
  useEffect(() => {
    if (activeTab === 'history' && selectedHistorySymbol) {
      if (activeHistorySymbolRef.current !== selectedHistorySymbol) activeHistorySymbolRef.current = selectedHistorySymbol;
      const key = `${selectedHistorySymbol}_${timeframe}`;
      if (!historicalData[key]) {
        if (!fetchingHistoryRef.current[key]) {
          fetchingHistoryRef.current[key] = true;
          if (aiAbortControllerRef.current) aiAbortControllerRef.current.abort(); 
          if (activeHistorySymbolRef.current === selectedHistorySymbol) { setAiSummary(null); setAiDetail(null); setUsedModel(null); setHistoryError(null); }
          fetchHistoricalData(selectedHistorySymbol, timeframe).finally(() => { fetchingHistoryRef.current[key] = false; });
        }
      } else if (activeHistorySymbolRef.current === selectedHistorySymbol && !isAiSummarizing) {
        setHistoryLoading(false); applyExistingReportForSymbol(selectedHistorySymbol);
      }
    }
  }, [activeTab, selectedHistorySymbol, timeframe, cloudReports]); 
  const performFetch = async (url) => {
	rawDataRef.current = [];
    setLoading(true); setError(null); setUpdateError(null); setRealTimePrices({}); setHistoricalData({}); setPortfolioHealth(null);
    let cleanUrl = url ? String(url).trim() : '';
    if (!cleanUrl) { setError('請輸入有效的網址'); setLoading(false); return; }
    fetchCloudReports(cleanUrl);
    const extractedId = extractSpreadsheetId(cleanUrl);
    if (extractedId && !cleanUrl.includes('output=csv') && !cleanUrl.includes('tqx=out:csv')) {
      cleanUrl = `https://docs.google.com/spreadsheets/d/${extractedId}/gviz/tq?tqx=out:csv&headers=1`;
    }
    try {
      const Papa = await loadPapaParse();
	  const fetchUrlWithBust = cleanUrl + (cleanUrl.includes('?') ? '&' : '?') + `_t=${Date.now()}`;
	  addLog('info', 'SHEET', `開始讀取 Google 試算表帳本 CSV...`);
      let csvText = null;
      try {
        const res = await fetch(fetchUrlWithBust, { method: 'GET', credentials: 'omit', cache: 'no-store' });
        if (res.ok) csvText = await res.text();
      } catch (e) {
        addLog('warn', 'SHEET', `直連帳本 CSV 受限，切換 Proxy 備援讀取...`);
      }
      if (!csvText || (csvText && String(csvText).trim().toLowerCase().startsWith('<html'))) csvText = await smartFetch(fetchUrlWithBust, 'text', 8000);
      const processCSVResults = (results) => {
        if (results.data && results.data.length > 0) {
          const validData = results.data.filter(row => row['標的'] && (row['價格'] || (isCashOrDeposit(row['類別'], row['標的']) && row['金額'])));
          if (validData.length === 0) throw new Error('CSV 中找不到資料');
          setRawData(validData);
		  addLog('ok', 'SHEET', `帳本載入完成：共 ${validData.length} 筆交易紀錄`);
          setInvestmentSettings(prev => {
            const updated = { ...prev };
            validData.forEach(row => {
              const sym = row['標的'];
              if (sym && !updated[sym]) {
                const defaultProfile = getDefaultStrategyProfile(sym, row['名稱'], row['類別'], 'CORE');
                updated[sym] = { type: 'CORE', profile: defaultProfile, isDCA: false, addon: 'PYRAMID', addon2: 'NONE', autoAnalyze: true };
              }
            });
            localStorage.setItem('investment_settings', JSON.stringify(updated));
            return updated;
          });
          const cachedPrices = getPriceCache(); const flatPrices = {};
          Object.keys(cachedPrices).forEach(key => { if (cachedPrices[key] && cachedPrices[key].price) flatPrices[key] = cachedPrices[key].price; });
          setRealTimePrices(flatPrices); setUsdRate(flatPrices['TWD=X'] || 1);
          setUsBondYields({ '10Y': flatPrices['^TNX'] || null, '20Y': flatPrices['^TYX'] || null, '30Y': flatPrices['^TYX'] || null });
          const cachedEtfData = {};
          Object.keys(cachedPrices).forEach(key => {
            if(cachedPrices[key]?.nav) cachedEtfData[key] = { ...cachedEtfData[key], nav: cachedPrices[key].nav, navSource: cachedPrices[key].navSource };
            if(cachedPrices[key]?.yield) cachedEtfData[key] = { ...cachedEtfData[key], yield: cachedPrices[key].yield, yieldSource: cachedPrices[key].yieldSource };
            if(cachedPrices[key]?.prevClose) cachedEtfData[key] = { ...cachedEtfData[key], prevClose: cachedPrices[key].prevClose };
          });
          setEtfExtraData(cachedEtfData); processData(validData, flatPrices, cachedEtfData); setLoading(false); fetchRealTimePrices(validData, false); 
          localStorage.setItem('investment_sheet_url', cleanUrl);
        } else { throw new Error('讀取到的資料為空'); }
      };
      if (csvText && !String(csvText).trim().toLowerCase().startsWith('<html')) {
        Papa.parse(csvText, { header: true, skipEmptyLines: true, complete: processCSVResults, error: (err) => { setError(`解析失敗: ${err.message}`); setLoading(false); } });
      } else {
        Papa.parse(cleanUrl, { download: true, header: true, skipEmptyLines: true, complete: processCSVResults, error: (err) => { setError(`全部讀取皆失敗: ${err.message}`); setLoading(false); } });
      }
    } catch (e) { 
	  addLog('error', 'SHEET', `帳本讀取失敗：${e.message}`);
      setError(`讀取失敗: ${e.message}`);
      setLoading(false); }
  };
  const handleFetchButton = () => { 
    localStorage.setItem('gemini_api_key', geminiApiKey); localStorage.setItem('gemini_model', selectedModel); localStorage.setItem('fee_discount', feeDiscount); localStorage.setItem('custom_proxy_url', customProxyUrl); localStorage.setItem('gas_webapp_url', gasWebAppUrl); localStorage.setItem('investment_report_sheet_url', reportSheetUrl); localStorage.setItem('investment_sort_config', JSON.stringify(sortConfig));
    if (customOrder.length > 0) localStorage.setItem('investment_custom_order', JSON.stringify(customOrder));
    localStorage.setItem('enable_web_auto_analysis', String(enableWebAutoAnalysis));
    setToast("設定已儲存！開始更新資料..."); 
    if (!sheetUrl) { if (rawData.length > 0) processData(rawData, realTimePrices, etfExtraData); return; } 
    performFetch(sheetUrl); 
  };
  const handleChatSend = async () => {
    if (!chatInput.trim() || !geminiApiKey) return;
    const userMsg = { role: 'user', content: chatInput }; setChatMessages(prev => [...prev, userMsg]); setChatInput(''); setIsChatLoading(true);
    const contextData = {
      totalAssetsWithCash: summary.totalValue,
      investedValue: summary.investedValue,
      investedCost: summary.investedCost,
      investedProfit: summary.investedPL,
      investedRoi: summary.investedROI,
      cashValue: summary.cashValue,
      cashWeightPct: Number(summary.cashWeightPct.toFixed(1)),
      totalRoiWithCash: summary.totalROIWithCash,
      totalRealizedProfit: summary.totalRealizedPL,
      holdings: aggregatedHoldings.map(h => ({
        symbol: h['標的'], name: h['名稱'], value: h.marketValue, roi: h.roi,
        profile: h.isCashDeposit
          ? '現金/高利率定存'
          : STRATEGY_PROFILES[resolveStrategyProfile(h['標的'], h['名稱'], h['類別'], investmentSettings[h['標的']])].label
      }))
    };
    const macroContextStr = formatMacroPromptText(macroData);
    const y10Val = macroData?.us10Y?.value ?? (usBondYields['10Y'] ? Number(usBondYields['10Y']) : null);
    const advice = evaluateMacroAdvice(macroData, y10Val);
    const regime = evaluateMacroRegimeFilters(macroData, yieldRocPaused);
    const prompt = `角色：專業投資顧問。使用者數據：${JSON.stringify(contextData)}。${macroContextStr}。目前財經景氣儀表板定位：「${advice.positionLabel}」（策略提示：${advice.strategyTip}）。殖利率ROC狀態：${regime.yieldRocStatusText}；利差情境：${regime.spreadRegimeLabel}。使用者問題：${userMsg.content} 請結合景氣定位與標的策略類型簡短專業回答。`;
    try {
      const { text: reply } = await callGeminiWithFallback(prompt); setChatMessages(prev => [...prev, { role: 'assistant', content: reply }]);
    } catch (err) { setChatMessages(prev => [...prev, { role: 'assistant', content: `抱歉，AI 暫時無法回應 (${String(err.message)})` }]); } finally { setIsChatLoading(false); }
  };
  
  const handleSettingChange = (symbol, key, value) => {
    const holding = aggregatedHoldings.find(h => h['標的'] === symbol);
    const watchItem = watchlistRef.current.find(w => w.symbol === symbol);
    const itemName = holding?.['名稱'] || watchItem?.name || symbol;
    const itemCategory = holding?.['類別'] || watchItem?.category || '股票';

    const currentSettings = investmentSettings[symbol] || {
      type: 'CORE',
      profile: getDefaultStrategyProfile(symbol, itemName, itemCategory, 'CORE'),
      isDCA: false, addon: 'PYRAMID', addon2: 'NONE', autoAnalyze: true
    };
    let nextEntry = { ...currentSettings, [key]: value };
    if (key === 'profile') {
      const normProf = normalizeStrategyProfile(value);
      if (normProf && STRATEGY_PROFILES[normProf]) {
        const nextType = STRATEGY_PROFILES[normProf].type;
        nextEntry.profile = normProf;
        nextEntry.type = nextType;
        const newClassifications = { ...assetClassifications, [symbol]: nextType };
        setAssetClassifications(newClassifications);
        localStorage.setItem('investment_asset_classifications', JSON.stringify(newClassifications));
        setToast(`${symbol} 策略類型已設為：${STRATEGY_PROFILES[normProf].label}`);
      }
    } else if (key === 'type') {
      const mappedProfile = getDefaultStrategyProfile(symbol, itemName, itemCategory, value);
      nextEntry.profile = mappedProfile;
      const newClassifications = { ...assetClassifications, [symbol]: value };
      setAssetClassifications(newClassifications);
      localStorage.setItem('investment_asset_classifications', JSON.stringify(newClassifications));
    }
    const newSettings = { ...investmentSettings, [symbol]: nextEntry };
    setInvestmentSettings(newSettings);
    localStorage.setItem('investment_settings', JSON.stringify(newSettings));
    if (key === 'autoAnalyze') {
      setToast(`${symbol} 自動分析已設為：${value ? '開啟 (ON)' : '關閉 (OFF)'}`);
    }
    // 全欄位即時同步至雲端 AI_策略設定 (確保觀察名單與持股皆與 GAS 排程 100% 同步)
    syncFullSettingToSheet(symbol, nextEntry);
  };
  
  const requestSort = (key) => {
    let direction = 'desc'; if (sortConfig.key === key && sortConfig.direction === 'desc') direction = 'asc';
    const newSortConfig = { key, direction }; setSortConfig(newSortConfig); localStorage.setItem('investment_sort_config', JSON.stringify(newSortConfig));
  };
  const moveItem = (symbol, direction) => {
    if (sortConfig.key !== 'manual') { const manualConfig = { key: 'manual', direction: 'asc' }; setSortConfig(manualConfig); localStorage.setItem('investment_sort_config', JSON.stringify(manualConfig)); }
    setCustomOrder(prev => {
      let newOrder = [...prev]; tradableSymbols.forEach(t => { if (!newOrder.includes(t['標的'])) newOrder.push(t['標的']); });
      const currentIndex = newOrder.indexOf(symbol); if (currentIndex === -1) return newOrder;
      const newIndex = currentIndex + direction; if (newIndex < 0 || newIndex >= newOrder.length) return newOrder;
      [newOrder[currentIndex], newOrder[newIndex]] = [newOrder[newIndex], newOrder[currentIndex]];
      localStorage.setItem('investment_custom_order', JSON.stringify(newOrder)); return newOrder;
    });
  };
  const handleAddPatch = () => {
    if (!patchDate || !patchPrice || !selectedHistorySymbol) { setToast('請至少輸入日期與收盤價'); return; }
    const c = parseFloat(patchPrice);
    const o = patchOpen !== '' ? parseFloat(patchOpen) : c;
    const h = Math.max(patchHigh !== '' ? parseFloat(patchHigh) : Math.max(o, c), o, c);
    const l = Math.min(patchLow !== '' ? parseFloat(patchLow) : Math.min(o, c), o, c);
    const v = patchVolume !== '' ? parseFloat(patchVolume) : 0;
    const currentObj = JSON.parse(localStorage.getItem('investment_manual_klines') || '{}');
    if (!currentObj[selectedHistorySymbol]) currentObj[selectedHistorySymbol] = {};
    currentObj[selectedHistorySymbol][patchDate] = { open: o, high: h, low: l, close: c, volume: v };
    localStorage.setItem('investment_manual_klines', JSON.stringify(currentObj));
    setManualKLinesState(currentObj);
    setPatchDate(''); setPatchOpen(''); setPatchHigh(''); setPatchLow(''); setPatchPrice(''); setPatchVolume('');
    setToast(`已新增/覆寫 ${selectedHistorySymbol} (${patchDate}) K線數據，重新計算指標中...`);
    setHistoricalData(prev => { const next = { ...prev }; delete next[`${selectedHistorySymbol}_${timeframe}`]; return next; });
  };
  const handleDeletePatch = (date) => {
    if (!selectedHistorySymbol) return;
    const currentObj = JSON.parse(localStorage.getItem('investment_manual_klines') || '{}');
    if (currentObj[selectedHistorySymbol] && currentObj[selectedHistorySymbol][date]) {
      delete currentObj[selectedHistorySymbol][date]; localStorage.setItem('investment_manual_klines', JSON.stringify(currentObj)); setManualKLinesState(currentObj); setToast(`已移除 ${date} 的自訂點位...`);
      setHistoricalData(prev => { const next = { ...prev }; delete next[`${selectedHistorySymbol}_${timeframe}`]; return next; });
    }
  };
  const SortIcon = ({ columnKey }) => {
    if (sortConfig.key !== columnKey) return <ArrowUpDown className="w-3 h-3 ml-1 text-slate-600 opacity-50" />;
    return sortConfig.direction === 'asc' ? <ArrowUp className="w-3 h-3 ml-1 text-blue-400" /> : <ArrowDown className="w-3 h-3 ml-1 text-blue-400" />;
  };
  useEffect(() => {
    const savedUrl = localStorage.getItem('investment_sheet_url'); const savedReportUrl = localStorage.getItem('investment_report_sheet_url'); const savedGasUrl = localStorage.getItem('gas_webapp_url'); const savedKey = localStorage.getItem('gemini_api_key'); const savedModel = localStorage.getItem('gemini_model'); const savedDiscount = localStorage.getItem('fee_discount'); const savedSort = localStorage.getItem('investment_sort_config'); const savedOrder = localStorage.getItem('investment_custom_order'); const savedSettings = localStorage.getItem('investment_settings'); const savedClassifications = localStorage.getItem('investment_asset_classifications'); const savedProxyUrl = localStorage.getItem('custom_proxy_url'); const savedManualKLines = localStorage.getItem('investment_manual_klines'); const savedSyncedReports = localStorage.getItem('alpha_synced_cloud_reports');
    const savedWebAuto = localStorage.getItem('enable_web_auto_analysis');
    const savedRightSide = localStorage.getItem('alpha_right_side_states');
    const savedYieldRocPaused = localStorage.getItem('alpha_yield_roc_paused');
    const savedVixTilt = localStorage.getItem('alpha_vix_tilt_active');
    const savedBearSteepTilt = localStorage.getItem('alpha_bear_steep_tilt_active');
	const savedTrailingExec = localStorage.getItem('alpha_trailing_exec_states');
    if (savedTrailingExec) { try { setTrailingExecStates(JSON.parse(savedTrailingExec)); } catch (e) {} }
	const savedWatchlist = localStorage.getItem('alpha_watchlist');
    if (savedWatchlist) {
      try {
        const parsedWatch = JSON.parse(savedWatchlist);
        if (Array.isArray(parsedWatch)) {
          watchlistRef.current = parsedWatch;
          setWatchlist(parsedWatch);
        }
      } catch (e) {}
    }
    if (savedKey) setGeminiApiKey(savedKey);
    if (savedReportUrl) setReportSheetUrl(savedReportUrl);
    if (savedGasUrl) setGasWebAppUrl(savedGasUrl);
    if (savedRightSide) { try { setRightSideStates(JSON.parse(savedRightSide)); } catch (e) {} }
	if (savedYieldRocPaused !== null) setYieldRocPaused(savedYieldRocPaused === 'true');
    if (savedVixTilt !== null) setVixTiltActive(savedVixTilt === 'true');
    if (savedBearSteepTilt !== null) setBearSteepTiltActive(savedBearSteepTilt === 'true');
    if (savedSyncedReports) {
      try {
        const parsed = JSON.parse(savedSyncedReports);
        Object.keys(parsed).forEach(k => {
          if (parsed[k]?.time) parsed[k].time = formatReportTimeTaipei(parsed[k].time);
        });
        cloudReportsRef.current = parsed;
        setCloudReports(parsed);
      } catch(e) {}
    }
    const isValidModel = AVAILABLE_MODELS.some(m => m.id === savedModel); setSelectedModel(savedModel && isValidModel ? savedModel : AVAILABLE_MODELS[0].id);
    if (savedDiscount) setFeeDiscount(parseFloat(savedDiscount)); if (savedSort) setSortConfig(JSON.parse(savedSort)); if (savedOrder) setCustomOrder(JSON.parse(savedOrder)); if (savedProxyUrl) setCustomProxyUrl(savedProxyUrl); if (savedManualKLines) setManualKLinesState(JSON.parse(savedManualKLines));
    if (savedWebAuto !== null) setEnableWebAutoAnalysis(savedWebAuto === 'true');
    let initialSettings = {};
    let settingsMigrated = false;
    if (savedSettings) {
      initialSettings = JSON.parse(savedSettings);
      Object.keys(initialSettings).forEach(key => {
        if (!initialSettings[key].addon2) initialSettings[key].addon2 = 'NONE';
        if (initialSettings[key].autoAnalyze === undefined) initialSettings[key].autoAnalyze = true;
        if (initialSettings[key].profile) {
          const normProf = normalizeStrategyProfile(initialSettings[key].profile);
          if (normProf && normProf !== initialSettings[key].profile) {
            initialSettings[key].profile = normProf;
            initialSettings[key].type = STRATEGY_PROFILES[normProf].type;
            settingsMigrated = true;
          }
        }
      });
      if (settingsMigrated) localStorage.setItem('investment_settings', JSON.stringify(initialSettings));
    } else if (savedClassifications) {
      const oldClass = JSON.parse(savedClassifications);
      Object.keys(oldClass).forEach(key => {
        initialSettings[key] = { type: oldClass[key], isDCA: false, addon: 'PYRAMID', addon2: 'NONE', autoAnalyze: true };
      });
    }
    setInvestmentSettings(initialSettings);
    const flatClass = {}; Object.keys(initialSettings).forEach(key => { flatClass[key] = initialSettings[key].type; }); setAssetClassifications(flatClass);
    const cache = getAiCache(); const signals = {}; Object.keys(cache).forEach(key => { if (cache[key].signal) signals[key] = cache[key].signal; }); setAiSignals(signals);
    const today = getTodayDate(); let cacheModified = false; Object.keys(cache).forEach(key => { if (cache[key].date !== today) { delete cache[key]; cacheModified = true; } }); if (cacheModified) localStorage.setItem('gemini_analysis_cache', JSON.stringify(cache));
    fetchMacroData(false, savedGasUrl || '');
    if (savedUrl) { setSheetUrl(savedUrl); performFetch(savedUrl); } else { processData(DEMO_DATA, {}); fetchRealTimePrices(DEMO_DATA); }
  }, []);
  const endIdx = zoom.endIndex === null ? currentChartData.length : Math.min(zoom.endIndex, currentChartData.length);
  const startIdx = Math.max(0, endIdx - zoom.count);
  const displayChartData = currentChartData.slice(startIdx, endIdx);
  const safeHoverIndex = (hoverIndex !== null && hoverIndex >= 0 && hoverIndex < displayChartData.length) ? hoverIndex : null;
  const activeIdx = safeHoverIndex !== null ? safeHoverIndex : Math.max(0, displayChartData.length - 1);
  const activeCandle = displayChartData[activeIdx] || { open: 0, high: 0, low: 0, close: 0, volume: 0, ts: Date.now(), date: '' };
  const safeOpen = activeCandle.open ?? activeCandle.close ?? 0;
  const safeHigh = activeCandle.high ?? activeCandle.close ?? 0;
  const safeLow = activeCandle.low ?? activeCandle.close ?? 0;
  const safeClose = activeCandle.close ?? 0;
  const prevC = activeIdx > 0 && displayChartData[activeIdx - 1] ? (displayChartData[activeIdx - 1].close ?? safeOpen) : safeOpen;
  const activeChange = safeClose - prevC;
  const activeChangePercent = prevC > 0 ? (activeChange / prevC) * 100 : 0;
  const activeColorClass = activeChange > 0 ? 'text-red-500' : activeChange < 0 ? 'text-green-500' : 'text-white';
  const activeSign = activeChange > 0 ? '▲ ' : activeChange < 0 ? '▼ ' : '';
  const formattedHoverDate = activeCandle.date ? activeCandle.date.replace(/-/g, '/') : (() => {
    const dObj = activeCandle.ts ? new Date(activeCandle.ts) : new Date();
    return `${dObj.getFullYear()}/${String(dObj.getMonth()+1).padStart(2,'0')}/${String(dObj.getDate()).padStart(2,'0')}`;
  })();
  const dateStr = safeHoverIndex !== null ? formattedHoverDate : `最新 (${formattedHoverDate})`;
  const currentMA5 = activeCandle.MA5 || 0;
  const currentMA20 = activeCandle.MA20 || 0;
  const currentMA60 = activeCandle.MA60 || 0;
  const currentMA120 = activeCandle.MA120 || 0;
  const currentMA240 = activeCandle.MA240 || 0;
  const currentBBUpper = activeCandle.BBU || 0;
  const currentBBLower = activeCandle.BBL || 0;
  const currentMACD = activeCandle.OSC || 0;
  const currentK = activeCandle.K || 50;
  const currentD = activeCandle.D || 50;
  const currentRSI = activeCandle.RSI14 || 50;
  const currentATR20 = activeCandle.ATR20 || 0;
  const currentATR20Pct = activeCandle.ATR20Pct || 0;
  const bias20 = currentMA20 > 0 ? ((safeClose - currentMA20) / currentMA20) * 100 : 0;
  const stockPrice = currentChartData.length > 0 ? (currentChartData[currentChartData.length - 1].close ?? 0) : 0;
  const currentRiskControls = (() => {
    const assetInfo = tradableSymbols.find(t => t['標的'] === selectedHistorySymbol);
    const ledgerState = ledgerResult.ledgerMap[selectedHistorySymbol];
    const settings = investmentSettings[selectedHistorySymbol] || { type: 'CORE' };
    const profileId = resolveStrategyProfile(selectedHistorySymbol, assetInfo?.['名稱'], assetInfo?.['類別'], settings);
    const avgCost = ledgerState?.hasPosition ? (assetInfo?.isUS ? ledgerState.avgCostRaw : ledgerState.avgCostTwd) : 0;
    const latestPt = currentChartData.length > 0 ? currentChartData[currentChartData.length - 1] : null;
    const prevPt = currentChartData.length > 1 ? currentChartData[currentChartData.length - 2] : latestPt;
    const prevCloseVal = etfExtraData[selectedHistorySymbol]?.prevClose ?? prevPt?.close ?? stockPrice;
    const us10YVal = macroData?.us10Y?.value ?? (usBondYields['10Y'] ? Number(usBondYields['10Y']) : null);
	const etfNav = etfExtraData[selectedHistorySymbol]?.nav;
    const etfPremiumPct = (etfNav && etfNav > 0 && stockPrice > 0) ? ((stockPrice - etfNav) / etfNav) * 100 : null;
    return evaluatePositionRiskControls({
      symbol: selectedHistorySymbol || '',
      name: assetInfo?.['名稱'] || '',
      etfPremiumPct,
      currentPrice: stockPrice,
      avgCost,
      ma60: latestPt?.MA60 ?? null,
      atr20: latestPt?.ATR20 ?? null,
      chartData: currentChartData,
      hasPosition: ledgerState ? ledgerState.hasPosition : Boolean(assetInfo?.shares > 0),
      shares: ledgerState?.shares ?? assetInfo?.shares ?? 0,
      isUS: assetInfo ? Boolean(assetInfo.isUS) : isUsAsset(selectedHistorySymbol),
      prevClose: prevCloseVal,
      bbu: latestPt?.BBU ?? null,
      waveStartDate: ledgerState?.waveStartDate || null,
      latestBuyDate: ledgerState?.lastBuyDate || null,
      lastClearedDate: ledgerState?.lastClearedDate || null,
      us10YVal,
      isCore: STRATEGY_PROFILES[profileId].type === 'CORE',
      profileId,
      macroData,
      prevYieldRocPaused: yieldRocPaused,
      persistedRightSideState: rightSideStates[selectedHistorySymbol] || null,
      ledgerTier1Executed: Boolean(ledgerState?.tier1Executed),
      ledgerTier1Date: ledgerState?.tier1ExecutedDate || '',
      ledgerTier2Executed: Boolean(ledgerState?.tier2Executed),
      ledgerTier2Date: ledgerState?.tier2ExecutedDate || '',
      manualTrailingExec: trailingExecStates[selectedHistorySymbol] || null
    });
  })();
  const bodySize = Math.abs(safeClose - safeOpen);
  const upperShadow = safeHigh - Math.max(safeOpen, safeClose);
  const lowerShadow = Math.min(safeOpen, safeClose) - safeLow;
  const candleRange = safeHigh - safeLow;
  const extRatio = candleRange > 0 ? Math.round(((safeClose - safeLow) / candleRange) * 100) : (safeClose >= safeOpen ? 60 : 40);
  const intRatio = 100 - extRatio;
  const bbStatus = currentBBUpper > 0 && safeClose >= currentBBUpper ? "觸及上軌" : currentBBLower > 0 && safeClose <= currentBBLower ? "觸及下軌" : safeClose >= currentMA20 ? "中軌偏強" : "中軌偏弱";
  const bbColor = bbStatus === "觸及上軌" ? "text-red-400" : bbStatus === "觸及下軌" ? "text-green-400" : "text-slate-200";
  const isRedK = safeClose >= safeOpen;
  const isLongRed = isRedK && safeOpen > 0 && (safeClose - safeOpen) / safeOpen > 0.03;
  const isLongBlack = !isRedK && safeOpen > 0 && (safeOpen - safeClose) / safeOpen > 0.03;
  const hasUpperShadow = upperShadow > bodySize * 2 && upperShadow > (safeOpen * 0.01);
  const hasLowerShadow = lowerShadow > bodySize * 2 && lowerShadow > (safeOpen * 0.01);
  const last10 = displayChartData.slice(-10);
  const winDays = last10.filter(d => (d.close ?? 0) >= (d.open ?? d.close ?? 0)).length;
  const winRate = last10.length > 0 ? Math.round((winDays / last10.length) * 100) : 50;
  const volMA5 = displayChartData.length >= 5 ? displayChartData.slice(-5).reduce((acc, curr) => acc + (curr.volume || 0), 0) / 5 : (activeCandle.volume || 0);
  const isVolUp = (activeCandle.volume || 0) > volMA5;
  let paddedMin = 0, paddedMax = 0, mapPriceY = () => 0;
  if (displayChartData.length > 0) {
    const allLows = displayChartData.map(d => d.low ?? d.close ?? 0);
    const allHighs = displayChartData.map(d => d.high ?? d.close ?? 0);
    const validMAs = displayChartData.map(d => [d.MA5, d.MA20, d.MA60, d.MA120, d.MA240, d.BBU, d.BBL]).flat().filter(v => v !== null && v !== undefined && !isNaN(v));
    const minPrice = Math.min(...allLows, ...validMAs);
    const maxPrice = Math.max(...allHighs, ...validMAs);
    const priceRange = maxPrice - minPrice || 1;
    paddedMin = minPrice - priceRange * 0.05;
    paddedMax = maxPrice + priceRange * 0.05;
    const paddedRange = paddedMax - paddedMin || 1;
    mapPriceY = (val) => 280 - (((val ?? paddedMin) - paddedMin) / paddedRange) * 260;
  }
  return (
    <div className="min-h-screen bg-slate-900 text-slate-100 font-sans pb-20 md:pb-0">
      {toast && <Toast message={toast} onClose={() => setToast(null)} />}
	  <TradeRecordModal
        isOpen={isTradeModalOpen}
        onClose={() => setIsTradeModalOpen(false)}
        onSubmit={handleRecordTrade}
        isSubmitting={isSubmittingTrade}
        holdings={sortedHoldings}
        clearedHoldings={clearedHoldings}
        watchlist={watchlistHoldings}
        realTimePrices={realTimePrices}
        usdRate={usdRate}
        feeDiscount={feeDiscount}
        gasWebAppUrl={gasWebAppUrl}
        prefill={tradeModalPrefill}
        onGoConfig={() => setActiveTab('config')}
      />
      <nav className="hidden md:block border-b border-slate-700 bg-slate-800/50 backdrop-blur-md sticky top-0 z-50">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 flex items-center justify-between h-16">
          <div className="flex items-center">
            <div className="bg-blue-600 p-2 rounded-lg"><TrendingUp className="h-6 w-6 text-white" /></div>
            <span className="ml-3 text-xl font-bold tracking-wider">Alpha 投資戰情室 <span className="text-xs font-mono text-blue-400 bg-blue-950/60 px-2 py-0.5 rounded border border-blue-500/30 ml-1">V58.9</span></span>
            {usdRate !== 1 && <span className="ml-4 text-xs bg-slate-700 px-2 py-1 rounded text-slate-300 flex items-center"><Globe className="w-3 h-3 mr-1"/> USD/TWD: {usdRate.toFixed(2)}</span>}
          </div>
          <div className="flex space-x-4 items-center">
            {['overview', 'history', 'chat', 'holdings', 'config'].map(tab => (
              <button
                key={tab}
                onClick={() => setActiveTab(tab)}
                className={`px-3 py-2 rounded-md text-sm font-medium transition-colors ${activeTab === tab ? 'bg-slate-900 text-blue-400' : 'text-slate-300 hover:bg-slate-700'}`}
              >
                {tab === 'overview' ? '資產總覽' : tab === 'history' ? '歷史走勢' : tab === 'chat' ? 'AI 助理' : tab === 'holdings' ? '持股明細' : '設定'}
              </button>
            ))}
            <button
              onClick={() => openTradeModal()}
              className="px-3 py-1.5 rounded-lg text-sm font-semibold bg-emerald-600 hover:bg-emerald-500 text-white flex items-center gap-1 shadow transition-colors"
            >
              <PlusCircle className="w-4 h-4" />新增交易
            </button>
          </div>
        </div>
      </nav>
      <div className="md:hidden fixed bottom-0 left-0 right-0 bg-slate-800 border-t border-slate-700 z-50 flex justify-around py-3 pb-safe">
        {[ { id: 'overview', icon: PieIcon, label: '總覽' }, { id: 'history', icon: LineIcon, label: '走勢' }, { id: 'chat', icon: MessageSquare, label: 'AI助理' }, { id: 'holdings', icon: FileText, label: '明細' }, { id: 'config', icon: Settings, label: '設定' } ].map(tab => (<button key={tab.id} onClick={() => setActiveTab(tab.id)} className={`flex flex-col items-center justify-center w-full ${activeTab === tab.id ? 'text-blue-400' : 'text-slate-400'}`}><tab.icon className="h-6 w-6 mb-1" /><span className="text-[10px]">{String(tab.label)}</span></button>))}
      </div>
      <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-4 md:py-8">
        {priceLoading && (
          <div className="mb-6 bg-blue-900/30 border border-blue-500/30 rounded-lg p-3 flex items-center justify-between animate-pulse"><div className="flex items-center"><Loader2 className="w-5 h-5 text-blue-400 animate-spin mr-3" /><span className="text-sm text-blue-200">{loadingMessage}</span></div><button onClick={() => { if (globalAbortRef.current) { globalAbortRef.current.abort(); } setPriceLoading(false); setUpdateError('已手動取消資料更新'); }} className="text-xs bg-red-900/50 text-red-200 px-2 py-1 rounded border border-red-500/50 flex items-center hover:bg-red-900/70"><XCircle className="w-3 h-3 mr-1" />停止</button></div>
        )}
        {updateError && <div className="mb-6 bg-red-900/30 border border-red-500/30 rounded-lg p-3 flex items-center"><AlertTriangle className="w-5 h-5 text-red-400 mr-3 flex-shrink-0" /><span className="text-sm text-red-200">{String(updateError)}</span></div>}
        {activeTab === 'overview' && (
          <div className="space-y-8">
             <KpiSummaryCards summary={summary} />
            {(() => {
              const y10Val = macroData?.us10Y?.value ?? (usBondYields['10Y'] ? Number(usBondYields['10Y']) : null);
              const advice = evaluateMacroAdvice(macroData, y10Val);
              const allocationPlan = evaluateMacroTargetAllocation({
                macroData,
                advice,
                yieldRocPaused,
                vixTiltActive,
                bearSteepTiltActive,
                holdings: aggregatedHoldings,
                investmentSettings
              });
              return (
                <>
                  <EconomicCycleDashboard
                    macroData={macroData}
                    advice={advice}
                    macroLoading={macroLoading}
                    onRefresh={() => fetchMacroData(true)}
                    yieldRocPaused={yieldRocPaused}
                  />
                  <TargetAllocationPanel allocationPlan={allocationPlan} advice={advice} />
                </>
              );
            })()}
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
              <div className="bg-slate-800 p-6 rounded-xl border border-slate-700 shadow-lg">
                <h3 className="text-lg font-semibold text-white mb-4 flex items-center"><PieIcon className="w-5 h-5 mr-2 text-blue-400" /> 資產類別配置</h3>
                <div className="h-80 w-full min-h-[320px]" style={{ height: 400 }}>
                  {allocationData.length > 0 ? (
                    <ResponsiveContainer width="100%" height="100%" minWidth={1} minHeight={1}><PieChart><Pie data={allocationData} cx="50%" cy="50%" innerRadius={60} outerRadius={100} paddingAngle={5} dataKey="value">{allocationData.map((entry, index) => <Cell key={`cell-${index}`} fill={CATEGORY_STYLES[entry.name]?.color || COLORS[index % COLORS.length]} />)}</Pie><RechartsTooltip itemStyle={{ color: '#f1f5f9' }} contentStyle={{ backgroundColor: '#1e293b', borderColor: '#334155', color: '#f1f5f9' }} formatter={(value) => formatCurrency(value)} /><Legend formatter={(value, entry) => { const p = entry?.payload?.percent ?? entry?.payload?.payload?.percent ?? 0; return `${String(value)} (${(p * 100).toFixed(1)}%)`; }} /></PieChart></ResponsiveContainer>
                  ) : <div className="flex h-full items-center justify-center text-slate-500">暫無數據</div>}
                </div>
              </div>
              <div className="bg-slate-800 p-6 rounded-xl border border-slate-700 shadow-lg">
                <h3 className="text-lg font-semibold text-white mb-4 flex items-center"><BarChart2 className="w-5 h-5 mr-2 text-purple-400" /> 持股標的分佈</h3>
                <div className="h-80 w-full min-h-[320px]" style={{ height: 400 }}>
                  {(() => {
                    const activeBarData = sortedHoldings
                      .filter(h => !isCashOrDeposit(h['類別'], h['標的']))
                      .map(item => ({ name: item['名稱'], value: item.marketValue }))
                      .sort((a, b) => b.value - a.value);
                    return activeBarData.length > 0 ? (
                      <ResponsiveContainer width="100%" height="100%" minWidth={1} minHeight={1}>
                        <BarChart data={activeBarData} layout="vertical">
                          <CartesianGrid strokeDasharray="3 3" stroke="#334155" horizontal={false} />
                          <XAxis type="number" stroke="#94a3b8" tickFormatter={(val) => `${val / 1000}k`} />
                          <YAxis dataKey="name" type="category" stroke="#94a3b8" width={80} />
                          <RechartsTooltip contentStyle={{ backgroundColor: '#1e293b', borderColor: '#334155', color: '#f1f5f9' }} formatter={(value) => formatCurrency(value)} />
                          <Bar dataKey="value" fill="#8B5CF6" radius={[0, 4, 4, 0]}>
                            {activeBarData.map((entry, index) => <Cell key={`cell-${index}`} fill={COLORS[index % COLORS.length]} />)}
                          </Bar>
                        </BarChart>
                      </ResponsiveContainer>
                    ) : <div className="flex h-full items-center justify-center text-slate-500">暫無數據</div>;
                  })()}
                </div>
              </div>
            </div>
            <div className="bg-gradient-to-br from-slate-800 to-slate-900 p-6 rounded-xl border border-slate-700 shadow-lg relative overflow-hidden">
              <div className="absolute top-0 right-0 w-64 h-64 bg-purple-500/10 rounded-full blur-3xl -mr-16 -mt-16 pointer-events-none"></div>
              <div className="flex flex-col md:flex-row justify-between items-start md:items-center mb-6 z-10 relative">
                <div><h3 className="text-xl font-bold text-white flex items-center"><Activity className="w-6 h-6 mr-2 text-purple-400" /> AI 投資組合總體健檢室 (含壓力測試)</h3><p className="text-sm text-slate-400 mt-1">由 AI 擔任首席投資長，針對您的資產配置、集中度曝險與 4 大極端市況進行壓力測試與評分。</p></div>
                {!portfolioHealth && !isHealthChecking && (<button onClick={generatePortfolioHealthCheck} className="mt-4 md:mt-0 px-6 py-2 bg-purple-600 hover:bg-purple-700 text-white rounded-lg font-medium shadow-lg hover:shadow-purple-500/25 transition-all flex items-center"><BrainCircuit className="w-5 h-5 mr-2" />開始健檢與壓力測試</button>)}
              </div>
              {isHealthChecking && <div className="flex flex-col items-center justify-center py-12"><Loader2 className="w-12 h-12 text-purple-500 animate-spin mb-4" /><p className="text-slate-300 font-medium">AI 正在執行投資組合壓力測試與風險結構模擬...</p></div>}
              {portfolioHealth && (
                <div className="animate-fade-in-up">
                  <div className="grid grid-cols-1 md:grid-cols-3 gap-6 mb-6">
                    <div className="bg-slate-800/50 rounded-lg p-5 border border-slate-700 flex flex-col items-center justify-center text-center"><span className="text-slate-400 text-sm mb-2">健康度評分</span><div className="relative"><svg className="w-24 h-24 transform -rotate-90"><circle cx="48" cy="48" r="40" stroke="currentColor" strokeWidth="8" fill="transparent" className="text-slate-700" /><circle cx="48" cy="48" r="40" stroke="currentColor" strokeWidth="8" fill="transparent" strokeDasharray={251.2} strokeDashoffset={251.2 - (251.2 * portfolioHealth.score) / 100} className={portfolioHealth.score >= 80 ? "text-green-500" : portfolioHealth.score >= 60 ? "text-yellow-500" : "text-red-500"} /></svg><span className="absolute top-1/2 left-1/2 transform -translate-x-1/2 -translate-y-1/2 text-3xl font-bold text-white">{portfolioHealth.score}</span></div></div>
                    <div className="bg-slate-800/50 rounded-lg p-5 border border-slate-700 flex flex-col items-center justify-center text-center"><span className="text-slate-400 text-sm mb-2">風險屬性判定</span><ShieldAlert className={`w-12 h-12 mb-2 ${portfolioHealth.risk.includes('高') ? 'text-red-400' : portfolioHealth.risk.includes('低') ? 'text-green-400' : 'text-yellow-400'}`} /><span className="text-xl font-bold text-white">{String(portfolioHealth.risk)}</span></div>
                    <div className="bg-slate-800/50 rounded-lg p-5 border border-slate-700 md:col-span-1"><span className="text-slate-400 text-sm mb-2 block text-center md:text-left">AI 分散與避險建議</span><ul className="space-y-2 mt-2">{portfolioHealth.suggestions.slice(0, 3).map((suggestion, idx) => (<li key={idx} className="flex items-start text-sm text-slate-300"><ClipboardCheck className="w-4 h-4 text-purple-400 mr-2 mt-0.5 flex-shrink-0" />{String(suggestion).replace(/^\d+\.\s*/, '').replace(/^- /, '')}</li>))}</ul></div>
                  </div>
                  <div className="bg-slate-900/50 rounded-lg p-5 border border-slate-700/50"><h4 className="text-white font-medium mb-2 flex items-center"><MessageSquare className="w-4 h-4 mr-2 text-blue-400" /> 總體分析與壓力測試報告</h4><p className="text-slate-300 text-sm leading-relaxed whitespace-pre-wrap">{String(portfolioHealth.comment)}</p></div>
                  <div className="mt-4 flex justify-end"><button onClick={generatePortfolioHealthCheck} className="text-xs text-slate-500 hover:text-slate-300 flex items-center"><RefreshCw className="w-3 h-3 mr-1" /> 重新健檢</button></div>
                </div>
              )}
            </div>
          </div>
        )}
        {activeTab !== 'overview' && activeTab !== 'chat' && (
          <KpiSummaryCards summary={summary} className="mb-8" />
        )}
        {activeTab === 'chat' && (
          <div className="max-w-4xl mx-auto h-[70vh] flex flex-col bg-slate-800 rounded-xl border border-slate-700 shadow-lg overflow-hidden">
            <div className="p-4 border-b border-slate-700 bg-slate-900/50 flex items-center"><Bot className="w-6 h-6 text-purple-400 mr-2" /><h3 className="font-semibold text-white">AI 投資顧問</h3></div>
            <div className="flex-1 overflow-y-auto p-4 space-y-4">{chatMessages.map((msg, idx) => (<div key={idx} className={`flex ${msg.role === 'user' ? 'justify-end' : 'justify-start'}`}><div className={`max-w-[80%] p-3 rounded-lg ${msg.role === 'user' ? 'bg-blue-600 text-white' : 'bg-slate-700 text-slate-200'}`}><p className="text-sm whitespace-pre-wrap break-words leading-relaxed">{String(msg.content)}</p></div></div>))}{isChatLoading && (<div className="flex justify-start"><div className="bg-slate-700 p-3 rounded-lg flex items-center"><Loader2 className="w-4 h-4 animate-spin text-purple-400 mr-2" /><span className="text-xs text-slate-400">AI 正在思考中...</span></div></div>)}<div ref={chatEndRef} /></div>
            <div className="p-4 border-t border-slate-700 bg-slate-900/50">
              <div className="flex gap-2 items-end">
                <textarea value={chatInput} onChange={(e) => setChatInput(e.target.value)} onKeyDown={(e) => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); if (chatInput.trim()) handleChatSend(); } }} placeholder="輸入您的問題... (Shift + Enter 換行)" className="flex-1 bg-slate-800 border border-slate-600 rounded-lg px-4 py-2 text-white focus:outline-none focus:border-blue-500 text-sm resize-y min-h-[42px] max-h-[150px] custom-scrollbar" rows={2} disabled={isChatLoading} />
                <button onClick={handleChatSend} disabled={isChatLoading || !chatInput.trim()} className="bg-purple-600 hover:bg-purple-700 text-white px-4 rounded-lg disabled:opacity-50 transition-colors h-[42px] flex items-center justify-center mb-[2px]"><Send className="w-4 h-4" /></button>
              </div>
            </div>
          </div>
        )}
        {activeTab === 'history' && (
          <div className="flex flex-col lg:grid lg:grid-cols-4 gap-6 h-full pb-20 md:pb-0 items-start">
            <div className={`lg:col-span-1 w-full bg-slate-800 rounded-xl border border-slate-700 shadow-lg overflow-hidden flex flex-col h-48 lg:h-[calc(100vh-7rem)] lg:sticky lg:top-20 flex-none transition-opacity duration-300 ${isUiLocked ? 'opacity-50 pointer-events-none' : 'opacity-100'}`}>
              <div className="p-4 border-b border-slate-700 bg-slate-900/50 flex justify-between items-center sticky top-0 z-10"><h3 className="font-semibold text-white flex items-center"><LineIcon className="w-5 h-5 mr-2 text-blue-400" /> 持股列表</h3></div>
              <div className="overflow-y-auto flex-1 p-2 space-y-2">
                {tradableSymbols.map((item) => {
                  const pId = resolveStrategyProfile(item['標的'], item['名稱'], item['類別'], investmentSettings[item['標的']]);
                  const pMeta = STRATEGY_PROFILES[pId];
                  return (
                    <button key={item['標的']} disabled={isUiLocked} onClick={() => { if(isUiLocked) return; setHoverIndex(null); setSelectedHistorySymbol(item['標的']); setTimeframe('1y_1d'); }} className={`w-full text-left px-4 py-3 rounded-lg transition-all border ${selectedHistorySymbol === item['標的'] ? 'bg-blue-600 border-blue-500 text-white shadow-md' : 'bg-slate-700/30 border-transparent text-slate-300 hover:bg-slate-700'} ${isUiLocked ? 'cursor-not-allowed' : ''}`}>
                      <div className="flex justify-between items-center gap-1">
                        <span className="font-bold">
                          {String(item['標的'])}
                          {!item.hasPosition && (
							<span className={`text-[10px] ml-1 ${item.isWatchlist ? 'text-purple-300' : 'text-cyan-300'}`}>
							{item.isWatchlist ? '(觀察)' : '(空手)'}
							</span>)}
                        </span>
                        <span className={`text-[10px] px-1.5 py-0.5 rounded border ${selectedHistorySymbol === item['標的'] ? 'bg-white/15 border-white/30 text-white' : `${pMeta.bg} ${pMeta.border} ${pMeta.color}`}`}>{pMeta.shortLabel}</span>
                      </div>
                      <div className="text-sm mt-1 truncate">{String(item['名稱'])}</div>
                      <div className="flex justify-between mt-1 text-xs opacity-70">
                        {item.hasPosition ? (
                          <>
                            <span>{formatCurrency(item.marketValue)}</span>
                            <span className={item.profitLoss >= 0 ? 'text-red-300' : 'text-green-300'}>{formatPercent(item.roi)}</span>
                          </>
                        ) : (
                        <span className={item.isWatchlist ? 'text-purple-300' : 'text-cyan-300'}>
							{item.isWatchlist ? '觀察名單追蹤' : '空手觀察中'}
						</span>
                        )}
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>
            <div className="lg:col-span-3 w-full flex flex-col relative h-auto gap-4">
              <div className="flex flex-col md:flex-row justify-between items-start md:items-center border border-slate-700 bg-slate-800 rounded-xl p-3 shadow-lg gap-4">
                <div className="flex items-center gap-3 flex-wrap">
                  <h1 className="text-2xl font-bold text-white tracking-wider">{String(selectedHistorySymbol || '')}</h1>
                  <h2 className="text-lg font-bold text-slate-300">{String(tradableSymbols.find(t => t['標的'] === selectedHistorySymbol)?.['名稱'] || '')}</h2>
                  <span className={`text-[11px] font-semibold px-2 py-0.5 rounded border ${currentRiskControls.profileMeta.bg} ${currentRiskControls.profileMeta.border} ${currentRiskControls.profileMeta.color}`}>{currentRiskControls.profileMeta.label}</span>
                  <div className={`text-2xl font-mono ${activeColorClass} font-bold ml-1`}>{formatPrice(stockPrice)}</div>
                  <div className={`flex flex-col ${activeColorClass} text-xs md:text-sm font-mono`}>
                    <span>{activeSign}{Math.abs(activeChange).toFixed(2)}</span>
                    <span>({Math.abs(activeChangePercent).toFixed(2)}%)</span>
                  </div>
                  {historyError && <span className="ml-2 text-[10px] text-red-400 bg-red-950/30 px-1.5 py-0.5 rounded border border-red-900/50">{String(historyError)}</span>}
                </div>
                <div className={`flex items-center gap-4 flex-wrap ${isUiLocked ? 'opacity-50 pointer-events-none' : ''}`}>
                  <div className="flex bg-slate-900 rounded-lg border border-slate-700 p-0.5">
                    {[{ id: '1y_1d', label: '1年日線' }, { id: '5y_1wk', label: '5年週線' }, { id: '10y_1mo', label: '10年月線' }].map(tf => (
                      <button key={tf.id} disabled={isUiLocked} onClick={() => { setHoverIndex(null); setTimeframe(tf.id); }} className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors ${timeframe === tf.id ? 'bg-blue-600 text-white shadow-sm' : 'text-slate-400 hover:text-white'}`}>{String(tf.label)}</button>
                    ))}
                  </div>
                  <button
                    onClick={() => {
                      if (isUiLocked) return;
                      const key = `${selectedHistorySymbol}_${timeframe}`;
                      fetchingHistoryRef.current[key] = false;
                      setHistoricalData(prev => { const next = { ...prev }; delete next[key]; return next; });
                      fetchHistoricalData(selectedHistorySymbol, timeframe).finally(() => { fetchingHistoryRef.current[key] = false; });
                    }}
                    disabled={isUiLocked}
                    className="px-3 py-1.5 rounded-lg text-xs font-medium border border-slate-600 text-slate-300 hover:bg-slate-700 transition-colors flex items-center bg-slate-800" title="清除快取並重新抓取"
                  >
                    <RefreshCw className={`w-3 h-3 ${historyLoading ? 'animate-spin' : ''} md:mr-1`} /><span className="hidden md:inline">重抓</span>
                  </button>
				  <button
                    onClick={() => {
                      const info = tradableSymbols.find(t => t['標的'] === selectedHistorySymbol);
                      if (!info) return;
                      openTradeModal({
                        symbol: info['標的'],
                        name: info['名稱'],
                        category: info['類別'],
                        sourceMode: info.hasPosition ? 'HOLDING' : (info.isWatchlist ? 'WATCHLIST' : 'HOLDING'),
                        direction: '買入'
                      });
                    }}
                    disabled={!selectedHistorySymbol || isUiLocked}
                    className="px-3 py-1.5 rounded-lg text-xs font-semibold bg-emerald-600 hover:bg-emerald-500 text-white transition-colors flex items-center gap-1 shadow-sm disabled:opacity-50"
                  >
                    <PlusCircle className="w-3.5 h-3.5" />記帳
                  </button>
                </div>
              </div>
              {historyLoading ? (
                <div className="flex-1 flex items-center justify-center min-h-[400px] bg-slate-800 border border-slate-700 rounded-xl"><div className="flex flex-col items-center"><Loader2 className="w-10 h-10 text-blue-500 animate-spin mb-3" /><span className="text-blue-300">計算技術指標中...</span></div></div>
              ) : currentChartData && currentChartData.length > 0 ? (
                <>
                  <Card className="h-[470px] md:h-[520px]" noPadding>
                    <div className="flex justify-between items-center p-2 border-b border-slate-700 text-xs bg-slate-900/50 z-10 relative">
                      <div className="flex gap-3 sm:gap-4 flex-wrap">
                        <span className="bg-blue-900/50 px-2 py-0.5 border border-blue-700/50 rounded flex items-center gap-1 text-blue-200 shadow-sm">主圖指標</span>
                        <span className="text-yellow-500 font-mono flex items-center">MA5: {currentMA5 > 0 ? currentMA5.toFixed(2) : '--'}</span>
                        <span className="text-cyan-400 font-mono flex items-center">MA20: {currentMA20 > 0 ? currentMA20.toFixed(2) : '--'}</span>
                        <span className="text-purple-400 font-mono flex items-center">MA60: {currentMA60 > 0 ? currentMA60.toFixed(2) : '--'}</span>
                        <span className="text-blue-500 font-mono flex items-center hidden sm:flex">MA120: {currentMA120 > 0 ? currentMA120.toFixed(2) : '--'}</span>
                        <span className="text-rose-500 font-mono flex items-center hidden md:flex">MA240: {currentMA240 > 0 ? currentMA240.toFixed(2) : '--'}</span>
                      </div>
                      <div className="hidden md:flex text-slate-400 items-center gap-2">
                        <span className="animate-pulse text-blue-400 opacity-70">💡 滾輪/雙指可縮放，拖曳可平移</span>
                      </div>
                    </div>
                    <div className="relative flex-1 p-2 flex h-full overflow-hidden">
                      <div className="w-28 border-r border-slate-700/50 pr-2 flex flex-col gap-1 text-[11px] font-mono shrink-0 z-10 bg-slate-800">
                        <div className={`border-b border-slate-700 pb-1 mb-1 whitespace-nowrap text-[10px] ${safeHoverIndex !== null ? 'text-blue-400 font-bold' : 'text-slate-300'}`}>{dateStr}</div>
                        <TextRow label="開" value={safeOpen.toFixed(2)} />
                        <TextRow label="高" value={safeHigh.toFixed(2)} valueColor="text-red-500" />
                        <TextRow label="低" value={safeLow.toFixed(2)} valueColor="text-green-500" />
                        <TextRow label="收" value={safeClose.toFixed(2)} valueColor={activeColorClass} />
                        <TextRow label="量" value={Math.floor((activeCandle.volume||0)/1000).toLocaleString()} valueColor="text-yellow-500" />
                        <div className={`py-0.5 ${activeColorClass} border-b border-slate-700 mb-0.5`}>{activeSign}{Math.abs(activeChange).toFixed(2)}</div>
                        <TextRow label="ATR20" value={currentATR20 > 0 ? `${currentATR20.toFixed(2)}` : '--'} valueColor="text-amber-300" />
                        <TextRow label="ATR%" value={currentATR20Pct > 0 ? `${currentATR20Pct.toFixed(1)}%` : '--'} valueColor="text-amber-300" />
                        <TextRow label="布林上" value={currentBBUpper > 0 ? currentBBUpper.toFixed(2) : '--'} valueColor="text-slate-300" />
                        <TextRow label="布林下" value={currentBBLower > 0 ? currentBBLower.toFixed(2) : '--'} valueColor="text-slate-300" />
                        {activeCandle.buyAction && (
                          <div className="mt-1 border-t border-slate-700 pt-1 bg-slate-900/80 -mx-1 px-1.5 pb-1 rounded shadow-inner">
                            <div className="text-[10px] text-purple-400 font-bold mb-0.5">💰 投資紀錄</div>
                            <TextRow label="日期" value={String(activeCandle.buyAction['日期'] || '').substring(5)} valueColor="text-white" />
                            <TextRow label="策略" value={String(activeCandle.buyAction['策略'] || '單筆')} valueColor="text-white" />
                            <TextRow label="買價" value={String(activeCandle.buyAction['價格'] ?? '')} valueColor="text-yellow-400" />
							{(() => {
                              const act = activeCandle.buyAction;
                              const noteKey = ['Note', 'note', '備註'].find(k => act[k] !== undefined && String(act[k]).trim() !== '')
                                || Object.keys(act).find(k => String(k || '').trim().toLowerCase().includes('note'));
                              const noteVal = noteKey ? String(act[noteKey] || '').trim() : '';
                              return noteVal ? (
                                <div className="text-[9px] text-slate-300 border-t border-slate-700/60 mt-0.5 pt-0.5 break-words leading-tight" title={noteVal}>
                                  📝 {noteVal}
                                </div>
                              ) : null;
                            })()}
                          </div>
                        )}
                        <div className="flex gap-1 mb-1 mt-1">
                          <button onClick={() => setActiveSubChart('MACD')} className={`flex-1 py-1 rounded text-[10px] ${activeSubChart === 'MACD' ? 'bg-blue-600 text-white' : 'bg-slate-700 text-slate-400 hover:bg-slate-600'}`}>MACD</button>
                          <button onClick={() => setActiveSubChart('KD')} className={`flex-1 py-1 rounded text-[10px] ${activeSubChart === 'KD' ? 'bg-blue-600 text-white' : 'bg-slate-700 text-slate-400 hover:bg-slate-600'}`}>KD</button>
                          <button onClick={() => setActiveSubChart('RSI')} className={`flex-1 py-1 rounded text-[10px] ${activeSubChart === 'RSI' ? 'bg-blue-600 text-white' : 'bg-slate-700 text-slate-400 hover:bg-slate-600'}`}>RSI</button>
                        </div>
                        {activeSubChart === 'MACD' && <TextRow label="MACD" value={currentMACD.toFixed(2)} valueColor={currentMACD > 0 ? "text-red-500" : "text-green-500"} />}
                        {activeSubChart === 'KD' && (<><TextRow label="K(9)" value={currentK.toFixed(1)} valueColor="text-yellow-400" /><TextRow label="D(9)" value={currentD.toFixed(1)} valueColor="text-blue-400" /></>)}
                        {activeSubChart === 'RSI' && <TextRow label="RSI(14)" value={currentRSI.toFixed(1)} valueColor="text-purple-400" />}
                      </div>
                      <div className="flex-1 relative bg-slate-900/30 overflow-hidden cursor-crosshair ml-1 touch-none" ref={svgRef} onMouseDown={handleMouseDown} onMouseUp={handleMouseUp} onMouseLeave={handleMouseLeave} onMouseMove={handleMouseMove} onWheel={handleWheel} onTouchStart={handleTouchStart} onTouchMove={handleTouchMove} onTouchEnd={handleTouchEnd} onTouchCancel={handleTouchEnd}>
                        <svg width="100%" height="100%" viewBox="0 0 800 520" preserveAspectRatio="none">
                          <g stroke="#334155" strokeWidth="0.5" strokeDasharray="4 4" opacity="0.5">
                            <line x1="0" y1="50" x2="800" y2="50" /><line x1="0" y1="150" x2="800" y2="150" /><line x1="0" y1="250" x2="800" y2="250" />
                            {activeSubChart === 'MACD' && <line x1="0" y1="470" x2="800" y2="470" stroke="#64748b" opacity="0.3" strokeDasharray="0"/>}
                            {activeSubChart === 'KD' && (<><line x1="0" y1="440" x2="800" y2="440" stroke="#ef4444" opacity="0.5" /><line x1="0" y1="500" x2="800" y2="500" stroke="#22c55e" opacity="0.5" /></>)}
                            {activeSubChart === 'RSI' && (<><line x1="0" y1="450" x2="800" y2="450" stroke="#ef4444" opacity="0.5" /><line x1="0" y1="490" x2="800" y2="490" stroke="#22c55e" opacity="0.5" /></>)}
                          </g>
                          {(() => {
                            const maxV = Math.max(...displayChartData.map(d => d.volume || 0), 1);
                            const mapVolH = (val) => ((val || 0) / maxV) * 70;
                            const maxMacdAbs = Math.max(...displayChartData.map(d => Math.abs(d.OSC || 0)), ...displayChartData.map(d => Math.abs(d.DIF || 0)), ...displayChartData.map(d => Math.abs(d.Signal || 0)), 0.01);
                            const mapMacdY = (val) => 470 - (val / maxMacdAbs) * 45; 
                            const spacing = 800 / Math.max(displayChartData.length, 1);
                            const barW = Math.max(1, spacing * 0.7);
                            return displayChartData.map((d, i) => {
                              const x = spacing * 0.5 + i * spacing;
                              const dClose = d.close ?? 0; const dOpen = d.open ?? dClose; const dHigh = d.high ?? Math.max(dOpen, dClose); const dLow = d.low ?? Math.min(dOpen, dClose);
                              const kColor = dClose >= dOpen ? "#ef4444" : "#22c55e";
                              const osc = d.OSC || 0; const oscColor = osc >= 0 ? "#ef4444" : "#22c55e";
                              return (
                                <g key={i}>
                                  <line x1={x} y1={mapPriceY(dHigh)} x2={x} y2={mapPriceY(dLow)} stroke={kColor} strokeWidth={barW>3?1.5:1} />
                                  <rect x={x-barW/2} y={mapPriceY(Math.max(dOpen, dClose))} width={barW} height={Math.max(1, Math.abs(mapPriceY(dOpen) - mapPriceY(dClose)))} fill={kColor} />
                                  <rect x={x-barW/2} y={400 - mapVolH(d.volume)} width={barW} height={mapVolH(d.volume)} fill={kColor} opacity="0.5" />
                                  {activeSubChart === 'MACD' && (<rect x={x-barW/2} y={osc >= 0 ? mapMacdY(osc) : 470} width={barW} height={Math.max(1, Math.abs(mapMacdY(osc) - 470))} fill={oscColor} opacity="0.7" />)}
                                </g>
                              );
                            });
                          })()}
                          {(() => {
                            const maxMacdAbs = Math.max(...displayChartData.map(d => Math.abs(d.OSC || 0)), ...displayChartData.map(d => Math.abs(d.DIF || 0)), ...displayChartData.map(d => Math.abs(d.Signal || 0)), 0.01);
                            const mapMacdY = (val) => 470 - (val / maxMacdAbs) * 45;
                            const mapKdY = (val) => 520 - (val / 100) * 100;
                            const mapRsiY = (val) => 520 - (val / 100) * 100;
                            const spacing = 800 / Math.max(displayChartData.length, 1);
                            const buildPath = (dataKey, mapFn) => {
                              let started = false;
                              return displayChartData.map((d, i) => {
                                const val = d[dataKey]; if (val === null || val === undefined || isNaN(val)) return '';
                                const x = spacing * 0.5 + i * spacing; const cmd = !started ? 'M' : 'L'; started = true; return `${cmd} ${x},${mapFn(val)}`;
                              }).filter(Boolean).join(' ');
                            };
                            return (
                              <g fill="none" strokeWidth="1.5">
                                <path d={buildPath('BBU', mapPriceY)} stroke="#8b5cf6" strokeWidth="1" strokeDasharray="3 3" opacity="0.6" />
                                <path d={buildPath('BBL', mapPriceY)} stroke="#8b5cf6" strokeWidth="1" strokeDasharray="3 3" opacity="0.6" />
                                <path d={buildPath('MA5', mapPriceY)} stroke="#eab308" />
                                <path d={buildPath('MA20', mapPriceY)} stroke="#22d3ee" />
                                <path d={buildPath('MA60', mapPriceY)} stroke="#c084fc" />
                                <path d={buildPath('MA120', mapPriceY)} stroke="#3b82f6" />
                                <path d={buildPath('MA240', mapPriceY)} stroke="#f43f5e" />
                                {activeSubChart === 'MACD' && (<><path d={buildPath('DIF', mapMacdY)} stroke="#f59e0b" strokeWidth="1" /><path d={buildPath('Signal', mapMacdY)} stroke="#3b82f6" strokeWidth="1" /></>)}
                                {activeSubChart === 'KD' && (<><path d={buildPath('K', mapKdY)} stroke="#facc15" strokeWidth="1.2" /><path d={buildPath('D', mapKdY)} stroke="#60a5fa" strokeWidth="1.2" /></>)}
                                {activeSubChart === 'RSI' && (<path d={buildPath('RSI14', mapRsiY)} stroke="#c084fc" strokeWidth="1.2" />)}
                              </g>
                            );
                          })()}
                          {(() => {
                            const spacing = 800 / Math.max(displayChartData.length, 1);
                            return displayChartData.map((d, i) => {
                              if (!d.buyAction) return null;
                              const x = spacing * 0.5 + i * spacing; const buyPrice = d.buyPricePoint || d.close; const y = mapPriceY(buyPrice);
                              const stratKey = d.buyAction['策略'];
							  const fallbackKey = d.buyAction.direction === 'SELL_ALL' ? '出清' : d.buyAction.direction === 'REDUCE' ? '減碼' : 'default';
							  const config = STRATEGY_CONFIG[stratKey] || STRATEGY_CONFIG[fallbackKey] || STRATEGY_CONFIG['default'];
                              return (<g key={`buy-${i}`}>{renderShape(config.shape, x, y, config.color, 5)}</g>);
                            });
                          })()}
                          {safeHoverIndex !== null && displayChartData[safeHoverIndex] && (() => {
                            const spacing = 800 / Math.max(displayChartData.length, 1); const x = spacing * 0.5 + safeHoverIndex * spacing;
                            const hCandle = displayChartData[safeHoverIndex]; const y = mapPriceY(hCandle.close ?? 0);
                            return (<g><line x1={x} y1="0" x2={x} y2="520" stroke="#94a3b8" strokeWidth="1" strokeDasharray="3 3" opacity="0.8" /><line x1="0" y1={y} x2="800" y2={y} stroke="#94a3b8" strokeWidth="1" strokeDasharray="3 3" opacity="0.8" /><circle cx={x} cy={y} r="3" fill={(hCandle.close ?? 0) >= (hCandle.open ?? hCandle.close ?? 0) ? "#ef4444" : "#22c55e"} /></g>);
                          })()}
                        </svg>
                      </div>
                      <div className="w-10 border-l border-slate-700/50 pl-1 py-1 flex flex-col text-[10px] text-slate-500 font-mono relative shrink-0 bg-slate-800">
                        {displayChartData.length > 0 && (
                          <div className="absolute top-0 bottom-0 w-full flex flex-col py-0">
                            <div className="flex flex-col justify-between" style={{ height: '57.69%' }}><span>{paddedMax.toFixed(0)}</span><span>{((paddedMax+paddedMin)/2).toFixed(0)}</span><span>{paddedMin.toFixed(0)}</span></div>
                            <div style={{ height: '3.85%' }}></div>
                            <div className="flex flex-col justify-end text-yellow-500 pb-1" style={{ height: '15.38%' }}>Vol</div>
                            <div style={{ height: '3.85%' }}></div>
                            <div className="flex flex-col justify-between pt-1 pb-1" style={{ height: '19.23%' }}>
                              {activeSubChart === 'MACD' && <div className="h-full flex items-center text-blue-400">MACD</div>}
                              {activeSubChart === 'KD' && (<><span className="text-yellow-400">80</span><span className="text-slate-600">KD</span><span className="text-yellow-400">20</span></>)}
                              {activeSubChart === 'RSI' && (<><span className="text-purple-400">70</span><span className="text-slate-600">RSI</span><span className="text-purple-400">30</span></>)}
                            </div>
                          </div>
                        )}
                      </div>
                    </div>
                    <div className="flex flex-col gap-1.5 px-3 py-2 border-t border-slate-700/50 text-[10px] text-slate-400 bg-slate-900/50">
                      <div className="flex flex-wrap items-center gap-x-4 gap-y-1">
                        <span className="font-semibold text-slate-300">主圖線型說明:</span>
                        <span className="flex items-center"><span className="inline-block w-3 h-0.5 bg-[#eab308] mr-1"></span>MA5(週)</span>
                        <span className="flex items-center"><span className="inline-block w-3 h-0.5 bg-[#22d3ee] mr-1"></span>MA20(月)</span>
                        <span className="flex items-center"><span className="inline-block w-3 h-0.5 bg-[#c084fc] mr-1"></span>MA60(季)</span>
                        <span className="flex items-center"><span className="inline-block w-3 h-0.5 bg-[#3b82f6] mr-1"></span>MA120(半年)</span>
                        <span className="flex items-center"><span className="inline-block w-3 h-0.5 bg-[#f43f5e] mr-1"></span>MA240(年)</span>
                        <span className="flex items-center"><span className="inline-block w-3 h-0.5 border-t border-dashed border-[#8b5cf6] mr-1"></span>布林帶</span>
                      </div>
                      <div className="flex flex-wrap items-center gap-x-4 gap-y-1">
                        <span className="font-semibold text-slate-300">過往交易策略:</span>
                        {Object.entries(STRATEGY_CONFIG).map(([key, config]) => key === 'default' ? null : (
                          <div key={key} className="flex items-center">
                            <svg width="14" height="14" className="mr-1 overflow-visible">{renderShape(config.shape, 7, 7, config.color, 4)}</svg>
                            {String(config.label)}
                          </div>
                        ))}
                      </div>
                    </div>
                  </Card>
                  <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4 mt-2">
                    <Card title="動態技術分析">
                      <div className="flex flex-col gap-1.5 mt-1">
                        <TextRow label="布林軌道" value={bbStatus} valueColor={bbColor} />
                        <TextRow label="多空排列" value={stockPrice > currentMA20 ? "站上月線" : "跌破月線"} valueColor={stockPrice > currentMA20 ? "text-red-500" : "text-green-500"} />
                        <TextRow label="月線乖離" value={`${bias20.toFixed(2)}%`} valueColor={Math.abs(bias20) > 8 ? "text-yellow-400" : "text-white"} />
                        <TextRow label="KD 狀態" value={currentK > 80 ? "高檔鈍化" : currentK < 20 ? "低檔超跌" : "中性區間"} valueColor={currentK > 80 ? "text-red-400" : currentK < 20 ? "text-green-400" : "text-white"} />
                      </div>
                    </Card>
                    <Card title="籌碼動態模擬">
                      <div className="flex flex-col gap-1.5 mt-1">
                        <TextRow label="當前力道" value={activeChangePercent > 0 ? "買盤轉強" : "賣壓湧現"} valueColor={activeColorClass} />
                        <TextRow label="量能狀態" value={isVolUp ? "爆量攻擊" : "量縮整理"} valueColor={isVolUp ? "text-yellow-400" : "text-slate-400"} />
                        <TextRow label="RSI 強弱" value={currentRSI > 70 ? "強勢區" : currentRSI < 30 ? "弱勢區" : "整理區"} valueColor={currentRSI > 70 ? "text-red-400" : currentRSI < 30 ? "text-green-400" : "text-white"} />
                      </div>
                    </Card>
                    <Card title="關鍵參考價位 (動態計算)" className="md:col-span-2">
                      <div className="flex flex-col gap-2 mt-2 px-2">
                        <div className="bg-red-900/20 border border-red-500/30 p-2 rounded flex justify-between items-center"><span className="text-xs text-red-400 font-bold">上檔壓力 (布林上軌)</span><span className="text-lg font-mono text-white">{currentBBUpper > 0 ? currentBBUpper.toFixed(2) : '--'}</span></div>
                        <div className="bg-green-900/20 border border-green-500/30 p-2 rounded flex justify-between items-center mt-2"><span className="text-xs text-green-400 font-bold">下檔支撐 (布林下軌)</span><span className="text-lg font-mono text-white">{currentBBLower > 0 ? currentBBLower.toFixed(2) : '--'}</span></div>
                      </div>
                    </Card>
                    <Card title="主力出貨警示" className="items-center justify-center py-2 lg:col-span-2">
                      <div className="flex justify-around w-full px-4 mb-3 mt-1">
                        <div className="flex flex-col items-center gap-1"><span className="text-[10px] text-slate-400">主力動向</span><IndicatorDot color={extRatio > 55 ? "red" : extRatio < 45 ? "green" : "yellow"} /></div>
                        <div className="flex flex-col items-center gap-1"><span className="text-[10px] text-slate-400">量價穩定度</span><IndicatorDot color={isVolUp && !isRedK ? "green" : isVolUp && isRedK ? "red" : "yellow"} /></div>
                        <div className="flex flex-col items-center gap-1"><span className="text-[10px] text-slate-400">乖離警示</span><IndicatorDot color={bias20 > 8 ? "green" : bias20 < -8 ? "red" : "yellow"} /></div>
                      </div>
                      <div className="flex items-center gap-2 mt-1"><span className={`bg-slate-900/80 px-2 py-0.5 text-xs rounded border ${extRatio > 55 ? 'text-red-400 border-red-500/50' : extRatio < 45 ? 'text-green-400 border-green-500/50' : 'text-yellow-400 border-yellow-500/50'}`}>{extRatio > 55 ? "偏多" : extRatio < 45 ? "偏空" : "中性"}</span><span className="text-xs text-slate-400 truncate">依內外盤與乖離綜合判定</span></div>
                    </Card>
                    <Card title="短線勝率 (近10日)" className="items-center justify-center relative overflow-hidden">
                      <div className="w-24 h-12 relative mt-3">
                        <svg viewBox="0 0 100 50" className="w-full h-full overflow-visible">
                          <path d="M 10 50 A 40 40 0 0 1 90 50" fill="none" stroke="#334155" strokeWidth="12" strokeLinecap="round" />
                          <path d="M 10 50 A 40 40 0 0 1 90 50" fill="none" stroke="url(#grad)" strokeWidth="12" strokeLinecap="round" pathLength="100" strokeDasharray="100" strokeDashoffset={100 - winRate} className="transition-all duration-1000 ease-out" />
                          <defs><linearGradient id="grad" x1="0%" y1="0%" x2="100%" y2="0%"><stop offset="0%" stopColor="#22c55e" /><stop offset="50%" stopColor="#eab308" /><stop offset="100%" stopColor="#ef4444" /></linearGradient></defs>
                        </svg>
                        <div className="absolute bottom-0 left-0 right-0 text-center flex flex-col"><span className="text-xl font-bold text-white">{winRate}%</span></div>
                      </div>
                      <div className="flex justify-between w-full px-6 text-[10px] text-slate-500 mt-2"><span>低</span><span className="text-yellow-400">紅K佔比</span><span>高</span></div>
                    </Card>
                    <Card title="內外盤氣勢分析" className="lg:col-span-2">
                      <div className="flex flex-col gap-2 mt-2 px-2">
                        <div className="flex justify-between text-sm"><span className="text-slate-400">內盤 (賣)</span><span className="text-green-500 font-mono">{intRatio}%</span></div>
                        <div className="flex justify-between text-sm"><span className="text-slate-400">外盤 (買)</span><span className="text-red-500 font-mono">{extRatio}%</span></div>
                        <div className="h-2.5 w-full flex bg-slate-700 rounded-full mt-1 overflow-hidden"><div className="h-full bg-green-500 transition-all duration-500" style={{ width: `${intRatio}%` }}></div><div className="h-full bg-red-500 transition-all duration-500" style={{ width: `${extRatio}%` }}></div></div>
                        <div className="text-center text-xs text-slate-400 mt-1.5">{extRatio > intRatio ? "買盤氣勢較強" : extRatio < intRatio ? "賣壓較為沉重" : "勢均力敵"}</div>
                      </div>
                    </Card>
                  </div>
                  <div className="grid grid-cols-1 lg:grid-cols-3 gap-4 mt-2">
                    <Card title="今日 K 線型態辨識">
                      <div className="grid grid-cols-[1fr_auto_2fr] gap-x-2 gap-y-2.5 text-[11px] md:text-xs mt-2 px-2">
                        <span className="text-slate-400">型態</span><span className="text-slate-400">狀態</span><span className="text-slate-400">說明</span>
                        <span className="text-white">紅黑K</span><span className={isRedK ? "text-red-500" : "text-green-500"}>{isRedK ? "收紅" : "收黑"}</span><span className="text-slate-400 truncate">目前收盤價關係</span>
                        <span className="text-white">長實體K</span><span className={isLongRed || isLongBlack ? "text-yellow-400" : "text-slate-500"}>{isLongRed || isLongBlack ? "成立" : "未成"}</span><span className="text-slate-400 truncate">實體大於3%</span>
                        <span className="text-white">帶上影線</span><span className={hasUpperShadow ? "text-yellow-400" : "text-slate-500"}>{hasUpperShadow ? "成立" : "未成"}</span><span className="text-slate-400 truncate">上影線&gt;實體2倍</span>
                        <span className="text-white">帶下影線</span><span className={hasLowerShadow ? "text-yellow-400" : "text-slate-500"}>{hasLowerShadow ? "成立" : "未成"}</span><span className="text-slate-400 truncate">下影線&gt;實體2倍</span>
                      </div>
                    </Card>
                    <Card title={`動態操作劇本與多維風控 (${currentRiskControls.profileMeta.label})`} className="lg:col-span-2">
                      <div className="flex flex-col gap-2 h-full">
                        <div className="grid grid-cols-3 gap-2 flex-1">
                          <div className="border border-red-500/30 bg-red-900/10 rounded flex flex-col">
                            <div className="text-center text-[10px] md:text-xs font-bold text-red-500 py-1.5 border-b border-red-500/30 bg-red-900/20">① 強勢突破腳本</div>
                            <div className="flex-1 p-2 flex flex-col justify-around text-[10px] md:text-xs">
                              <div className="flex justify-between"><span className="text-slate-400">進場</span><span className="font-mono text-white">{(stockPrice * 1.01).toFixed(2)}</span></div>
                              <div className="flex justify-between"><span className="text-slate-400">停損</span><span className="font-mono text-green-400">{(stockPrice * 0.98).toFixed(2)}</span></div>
                              <div className="flex justify-between"><span className="text-slate-400">目標</span><span className="font-mono text-red-400">{(stockPrice * 1.05).toFixed(2)}</span></div>
                            </div>
                          </div>
                          <div className="border border-yellow-500/30 bg-yellow-900/10 rounded flex flex-col">
                            <div className="text-center text-[10px] md:text-xs font-bold text-yellow-500 py-1.5 border-b border-yellow-500/30 bg-yellow-900/20">② 區間震盪腳本</div>
                            <div className="flex-1 p-2 flex flex-col justify-around text-[10px] md:text-xs">
                              <div className="flex justify-between"><span className="text-slate-400">進場</span><span className="font-mono text-white">{(stockPrice * 0.98).toFixed(2)}</span></div>
                              <div className="flex justify-between"><span className="text-slate-400">停損</span><span className="font-mono text-green-400">{(stockPrice * 0.95).toFixed(2)}</span></div>
                              <div className="flex justify-between"><span className="text-slate-400">目標</span><span className="font-mono text-red-400">{(stockPrice * 1.02).toFixed(2)}</span></div>
                            </div>
                          </div>
                          <div className="border border-green-500/30 bg-green-900/10 rounded flex flex-col">
                            <div className="text-center text-[10px] md:text-xs font-bold text-green-500 py-1.5 border-b border-green-500/30 bg-green-900/20">③ 弱勢回測腳本</div>
                            <div className="flex-1 p-2 flex flex-col justify-around text-[10px] md:text-xs">
                              <div className="flex justify-between"><span className="text-slate-400">進場</span><span className="font-mono text-white">{(stockPrice * (1 - 0.07 * currentRiskControls.sizingInfo.effectiveMultiplier)).toFixed(2)}</span></div>
                              <div className="flex justify-between"><span className="text-slate-400">停損</span><span className="font-mono text-green-400">{(stockPrice * (1 - 0.10 * currentRiskControls.sizingInfo.effectiveMultiplier)).toFixed(2)}</span></div>
                              <div className="flex justify-between"><span className="text-slate-400">目標</span><span className="font-mono text-red-400">{(stockPrice * 0.97).toFixed(2)}</span></div>
                            </div>
                          </div>
                        </div>
                        <div className={`px-2.5 py-1.5 rounded border text-[10px] md:text-xs flex flex-col gap-1 ${currentRiskControls.sizingInfo.regime.isYieldRocPaused ? 'bg-rose-950/50 border-rose-500/50 text-rose-200' : currentRiskControls.sizingInfo.effectiveMultiplier > 1 ? 'bg-amber-950/40 border-amber-500/40 text-amber-200' : 'bg-slate-900/60 border-slate-700 text-slate-300'}`}>
                          <div className="flex flex-wrap items-center justify-between gap-2">
                            <span className="font-semibold">
                              {currentRiskControls.sizingInfo.regime.isYieldRocPaused
                                ? `🚫 殖利率ROC暫緩加碼：${currentRiskControls.sizingInfo.regime.yieldRocStatusText}`
                                : `⚖️ ${currentRiskControls.sizingInfo.sizingReason}`}
                            </span>
                            <span className="font-mono text-cyan-300 font-bold">權重: {currentRiskControls.sizingInfo.sizingWeight.toFixed(2)}x</span>
                          </div>
                          <div className="flex flex-wrap gap-3 font-mono border-t border-slate-700/50 pt-1">
                            <span>S1(-{currentRiskControls.sizingInfo.adjustedTiers[0]}%): <b className="text-amber-300">{(stockPrice * (1 - currentRiskControls.sizingInfo.adjustedTiers[0] / 100)).toFixed(2)}</b></span>
                            <span>S2(-{currentRiskControls.sizingInfo.adjustedTiers[1]}%): <b className="text-amber-300">{(stockPrice * (1 - currentRiskControls.sizingInfo.adjustedTiers[1] / 100)).toFixed(2)}</b></span>
                            <span>S3(-{currentRiskControls.sizingInfo.adjustedTiers[2]}%): <b className="text-amber-300">{(stockPrice * (1 - currentRiskControls.sizingInfo.adjustedTiers[2] / 100)).toFixed(2)}</b></span>
                          </div>
                        </div>
                        <div className={`px-2.5 py-1.5 rounded border text-[10px] md:text-xs flex flex-wrap items-center justify-between gap-2 ${currentRiskControls.rightSide.status === 'CONFIRMED_BUY' ? 'bg-emerald-950/60 border-emerald-500/60 text-emerald-200' : currentRiskControls.rightSide.status === 'WAITING' ? 'bg-blue-950/50 border-blue-500/50 text-blue-200' : currentRiskControls.rightSide.status === 'ALREADY_TRIGGERED' ? 'bg-purple-950/40 border-purple-500/50 text-purple-200' : 'bg-slate-900/60 border-slate-700 text-slate-300'}`}>
                          <div>
                            <span className="font-bold mr-1.5">
                              {currentRiskControls.rightSide.status === 'CONFIRMED_BUY'
                                ? '✅ 今日首次右側確認買進'
                                : currentRiskControls.rightSide.status === 'WAITING'
                                  ? '⏳ 跌幅達標 (等待首次右側確認)'
                                  : currentRiskControls.rightSide.status === 'ALREADY_TRIGGERED'
                                    ? 'ℹ️ 本波首次右側訊號已出現'
                                    : '🔍 右側確認待命'}
                            </span>
                            <span className="text-[10px] opacity-90">
                              {currentRiskControls.rightSide.status === 'CONFIRMED_BUY'
                                ? `${currentRiskControls.rightSide.confirmReasons.join(' + ')}｜買進後自動重置`
                                : currentRiskControls.rightSide.status === 'WAITING'
                                  ? `自 ${currentRiskControls.rightSide.triggerDate} 跌達 ${currentRiskControls.rightSide.triggerDrawdownPct.toFixed(1)}%，等待首次不破前低收紅K或站上MA5`
                                  : currentRiskControls.rightSide.status === 'ALREADY_TRIGGERED'
                                    ? `首次確認日 ${currentRiskControls.rightSide.firstConfirmDate}，今日非首日避免追價`
                                    : `距60日高點 ${currentRiskControls.rightSide.currentDrawdownPct.toFixed(1)}% (門檻 -${currentRiskControls.rightSide.s1ThresholdPct}%)`}
                            </span>
                          </div>
                          {(currentRiskControls.rightSide.status === 'WAITING' || currentRiskControls.rightSide.status === 'CONFIRMED_BUY' || currentRiskControls.rightSide.status === 'ALREADY_TRIGGERED') && (
                            <button
                              onClick={() => {
                                persistRightSideState(selectedHistorySymbol, { pendingBuy: false, lastResetDate: getTodayDate() });
                                syncResetPendingBuyToSheet(selectedHistorySymbol);
                                setToast(`已重置 ${selectedHistorySymbol} 右側確認波段`);
                              }}
                              className="px-2 py-0.5 rounded bg-slate-800 hover:bg-slate-700 border border-slate-500/60 text-[10px] text-white"
                            >
                              重置波段標籤
                            </button>
                          )}
                        </div>
                        <div className={`px-2.5 py-1.5 rounded border text-[10px] md:text-xs flex flex-col gap-1 ${(currentRiskControls.isTrailingStopExitAll || currentRiskControls.isEmergencyExit || currentRiskControls.isAtrStopTriggered) ? 'bg-rose-950/60 border-rose-500/70 text-rose-200' : (currentRiskControls.isBondTrailingReduceTier2 || currentRiskControls.isBondTrailingReduceTier1 || currentRiskControls.isTrailingStopReduce50 || currentRiskControls.isTrailingStopReduce25 || currentRiskControls.isAddOnFrozen) ? 'bg-amber-950/50 border-amber-500/50 text-amber-200' : 'bg-slate-900/60 border-slate-700 text-slate-300'}`}>
                          <div className="flex flex-wrap items-center justify-between gap-2">
                            <span className="font-semibold">
                              {currentRiskControls.isAddOnFrozen
                                ? `🧊 加碼1/2已凍結 (10Y美債 ${currentRiskControls.us10YVal.toFixed(2)}% > 4.5% 且破MA60)`
                                : currentRiskControls.isBondCore
                                  ? `🛡️ 債券留底模式(${currentRiskControls.isLongBond ? '長天期' : '中短天期'})｜10Y ${currentRiskControls.us10YVal !== null ? currentRiskControls.us10YVal.toFixed(2) + '%' : '--'}${currentRiskControls.isBondYieldLow ? ' ⚠️<3.5%輪動警戒' : ''}`
                                  : `📌 10Y美債 ${currentRiskControls.us10YVal !== null ? currentRiskControls.us10YVal.toFixed(2) + '%' : '--'}｜衛星硬停損 ${currentRiskControls.hardStopThreshold}%`}
                            </span>
                            <span className="font-mono">
                              {currentRiskControls.isBondCore
                                ? (currentRiskControls.isBondCoreBaseProtected
                                  ? `🔒 已保留核心領息底倉 (雙段完成)`
                                  : currentRiskControls.isBondTrailingArmed
                                    ? `🎯 債券鎖利已啟動(>=+${currentRiskControls.bondTrailingArmPct}%)｜回撤 ${Math.abs(currentRiskControls.waveDrawdownPct).toFixed(1)}%`
                                    : `鎖利待命 (最高 ${currentRiskControls.peakRoiPct !== null ? `${currentRiskControls.peakRoiPct >= 0 ? '+' : ''}${currentRiskControls.peakRoiPct.toFixed(1)}%` : '--'} / 門檻 +${currentRiskControls.bondTrailingArmPct}%)`)
                                : currentRiskControls.isTrailingStopArmed
                                  ? `🎯 高層鎖利(>=35%)｜回撤 ${Math.abs(currentRiskControls.waveDrawdownPct).toFixed(1)}%`
                                  : currentRiskControls.isTrailingTier1Armed
                                    ? `🎯 衛星第一層鎖利(>=20%)｜回撤 ${Math.abs(currentRiskControls.waveDrawdownPct).toFixed(1)}%`
                                    : `鎖利待命 (最高 ${currentRiskControls.peakRoiPct !== null ? `${currentRiskControls.peakRoiPct >= 0 ? '+' : ''}${currentRiskControls.peakRoiPct.toFixed(1)}%` : '--'})`}
                            </span>
                          </div>

                          {/* 主題型衛星專屬 ATR / 硬停損 / +20% 鎖利 */}
                          {currentRiskControls.hasPosition && currentRiskControls.isThemeSatellite && (
                            <div className="flex flex-wrap items-center justify-between gap-2 font-mono text-[10px] border-t border-slate-700/60 pt-1">
                              <span>
                                ATR停損({currentRiskControls.atrStopMultiplier}x): <b className={currentRiskControls.isAtrStopTriggered ? 'text-rose-400' : 'text-amber-300'}>≤ {currentRiskControls.exitPlan.activeAtrTriggerPrice != null ? currentRiskControls.exitPlan.activeAtrTriggerPrice.toFixed(2) : '--'}</b> (賣 {currentRiskControls.exitPlan.sellAllText})
                              </span>
                              <span>
                                硬停損({currentRiskControls.hardStopThreshold}%破季線): <b className="text-rose-300">≤ {currentRiskControls.exitPlan.hardStopEffectivePrice != null ? currentRiskControls.exitPlan.hardStopEffectivePrice.toFixed(2) : '--'}</b> (賣 {currentRiskControls.exitPlan.sellAllText})
                              </span>
                              <span>
                                +20%鎖利1: <b className="text-cyan-300">{currentRiskControls.isTrailingTier1Armed ? `≤ ${currentRiskControls.trailingTier1ReducePrice.toFixed(2)}` : `啟動價 ${currentRiskControls.trailingTier1ArmPrice.toFixed(2)}`}</b> (賣 {currentRiskControls.exitPlan.sellTier1Text})
                              </span>
                            </div>
                          )}

                          {/* 債券型核心 (BOND_CORE) 方案 B 專屬兩段留底鎖利列 */}
                          {currentRiskControls.hasPosition && currentRiskControls.isBondCore && (
                            <div className="flex flex-wrap items-center justify-between gap-2 font-mono text-[10px] border-t border-slate-700/60 pt-1">
                              <span>波段高點: <b className="text-white">{currentRiskControls.wavePeakPrice.toFixed(2)}</b> (啟動價 {currentRiskControls.bondTrailingArmPrice.toFixed(2)})</span>
                              <span>第一道(-{currentRiskControls.bondTier1DrawdownPct}%): <b className="text-cyan-300">≤ {currentRiskControls.bondTier1ReducePrice.toFixed(2)}</b> (賣35% {currentRiskControls.exitPlan.sellTier1Text})</span>
                              <span>第二道(-{currentRiskControls.bondTier2DrawdownPct}%): <b className="text-amber-300">≤ {currentRiskControls.bondTier2ReducePrice.toFixed(2)}</b> (賣剩餘50% {currentRiskControls.exitPlan.sellTier2Text}｜留底倉)</span>
                            </div>
                          )}

                          {/* 股票型標的 (+35% 鎖利2/3) */}
                          {currentRiskControls.hasPosition && !currentRiskControls.isBondCore && (currentRiskControls.isTrailingStopArmed || currentRiskControls.isTrailingTier1Armed) && (
                            <div className="flex flex-wrap items-center justify-between gap-2 font-mono text-[10px] border-t border-slate-700/60 pt-1">
                              <span>波段高點: <b className="text-white">{currentRiskControls.wavePeakPrice.toFixed(2)}</b> (持 {currentRiskControls.exitPlan.totalSharesText})</span>
                              <span>鎖利2(-12%): <b className="text-amber-300">≤ {currentRiskControls.trailingReducePrice.toFixed(2)}</b> (賣 {currentRiskControls.exitPlan.sellTier2Text})</span>
                              <span>鎖利3(-18%): <b className="text-rose-400">≤ {currentRiskControls.trailingExitAllPrice.toFixed(2)}</b> (賣 {currentRiskControls.exitPlan.sellAllText})</span>
                            </div>
                          )}

                          {/* 一般逢高減碼列 */}
                          {currentRiskControls.hasPosition && (
                            <div className="flex flex-wrap items-center justify-between gap-2 font-mono text-[10px] border-t border-slate-700/60 pt-1 text-slate-300">
                              <span>
                                {currentRiskControls.isBondCore ? '逢高輪動減碼' : '一般逢高減碼'}({currentRiskControls.exitPlan.generalReducePct}%): <b className="text-emerald-300">≥ {currentRiskControls.exitPlan.generalReduceMinPrice.toFixed(2)} (昨收以上)</b> 賣 {currentRiskControls.exitPlan.sellGeneralText}
                              </span>
                              {currentRiskControls.isBondCore ? (
                                <span className="text-purple-300">
                                  過熱門檻: +{currentRiskControls.bondGeneralRoiPct}% / 乖離+{currentRiskControls.bondGeneralBiasPct}% / 溢價+{currentRiskControls.bondGeneralPremPct}%
                                </span>
                              ) : currentRiskControls.exitPlan.generalReduceRefHighPrice && (
                                <span className="text-slate-400">布林上軌壓力: {currentRiskControls.exitPlan.generalReduceRefHighPrice.toFixed(2)}</span>
                              )}
                            </div>
                          )}

                          {/* 波段起算日與鎖利已執行雲端開關 */}
                          {currentRiskControls.hasPosition ? (
                            <div className="flex flex-wrap items-center justify-between gap-2 text-[10px] border-t border-slate-700/60 pt-1.5">
                              <span className="text-slate-400">
                                波段起算：<b className="text-slate-200">{currentRiskControls.waveStartDate || '歷史首筆'}</b>
                              </span>
                              <div className="flex flex-wrap items-center gap-1.5">
                                {(currentRiskControls.isThemeSatellite || currentRiskControls.isBondCore) && (
                                  <button
                                    onClick={() => toggleTrailingExecFlag(selectedHistorySymbol, 'TIER1', !currentRiskControls.tier1AlreadyDone, currentRiskControls.waveStartDate)}
                                    className={`px-2 py-0.5 rounded border transition-colors ${currentRiskControls.tier1AlreadyDone ? 'bg-emerald-900/70 border-emerald-400/60 text-emerald-200' : 'bg-slate-800 hover:bg-slate-700 border-slate-600 text-slate-300'}`}
                                  >
                                    {currentRiskControls.tier1AlreadyDone
                                      ? `✅ ${currentRiskControls.isBondCore ? '第一道(減35%)' : '第一層'}已執行(${currentRiskControls.tier1ExecutedDate || '本波'})`
                                      : (currentRiskControls.isBondCore ? `標記第一道(-${currentRiskControls.bondTier1DrawdownPct}%減35%)已執行` : '標記第一層(+20%)已減碼')}
                                  </button>
                                )}
                                <button
                                  onClick={() => toggleTrailingExecFlag(selectedHistorySymbol, 'TIER2', !currentRiskControls.tier2AlreadyDone, currentRiskControls.waveStartDate)}
                                  className={`px-2 py-0.5 rounded border transition-colors ${currentRiskControls.tier2AlreadyDone ? 'bg-emerald-900/70 border-emerald-400/60 text-emerald-200' : 'bg-slate-800 hover:bg-slate-700 border-slate-600 text-slate-300'}`}
                                >
                                  {currentRiskControls.tier2AlreadyDone
                                    ? `✅ ${currentRiskControls.isBondCore ? '第二道(留底倉)' : '第二層'}已執行(${currentRiskControls.tier2ExecutedDate || '本波'})`
                                    : (currentRiskControls.isBondCore ? `標記第二道(-${currentRiskControls.bondTier2DrawdownPct}%減50%)已執行` : '標記第二層(+35%)已減碼')}
                                </button>
                              </div>
                            </div>
                          ) : (
                            <div className="text-[10px] text-cyan-300 border-t border-slate-700/60 pt-1">
                              {currentRiskControls.lastClearedDate
                                ? `⚪ 目前空手（已出清歸零於 ${currentRiskControls.lastClearedDate}），波段高點、鎖利旗標與右側波段皆已自動重置，專注觀察下一次買點。`
                                : `👁️ 觀察名單追蹤中（尚未建倉），系統與雲端排程將自動監控右側確認與總經濾網，評估首次進場投資時機。`}
                            </div>
                          )}
                        </div>
                      </div>
                    </Card>
                  </div>
                  <div className="flex flex-col mt-4 relative z-10 bg-slate-800 rounded-xl border border-slate-700 shadow-lg p-4">
                    <div className="flex-none flex items-center justify-between mb-4 flex-wrap gap-2">
                      <div className="flex items-center flex-wrap gap-2">
                        <Sparkles className="w-5 h-5 text-purple-400 mr-2 flex-none" />
                        <h4 className="text-white font-semibold">AI 智能分析與決策</h4>
                        {usedModel === '雲端自動排程' ? (
                          <span className="ml-2 text-xs px-2 py-0.5 rounded bg-blue-900/50 text-blue-300 border border-blue-600 shadow-sm">☁️ 雲端表單報告 ({cloudReportTime})</span>
                        ) : usedModel && (
                          <span className="ml-2 text-xs px-2 py-0.5 rounded bg-slate-700 text-slate-300 border border-slate-600">
                            {String(AVAILABLE_MODELS.find(m => m.id === usedModel)?.name || usedModel)} 
                            {isCachedResult ? <span className="text-slate-500"> (已快取/同步)</span> : <span className="text-green-400"> (本次生成並同步)</span>}
                          </span>
                        )}
                        {(() => {
                          const displayedSignal = aiAnalysisType === 'STRATEGY_BACKTEST' ? aiSignals[`${selectedHistorySymbol}_BACKTEST`] : aiSignals[selectedHistorySymbol];
                          return (
                            <>
                              {displayedSignal === 'SELL_ALL' && (<div className="flex items-center lg:ml-3 bg-rose-950/80 px-2.5 py-1 rounded border border-rose-500 shadow-[0_0_10px_rgba(244,63,94,0.4)]"><div className="w-2 h-2 rounded-full bg-rose-500 animate-ping mr-2" /><span className="text-xs text-rose-300 font-extrabold">建議全數出清</span></div>)}
                              {displayedSignal === 'REDUCE' && (<div className="flex items-center lg:ml-3 bg-red-900/30 px-2 py-1 rounded border border-red-500/30"><div className="w-2 h-2 rounded-full bg-red-500 animate-pulse mr-2" /><span className="text-xs text-red-400 font-bold">建議減少持股</span></div>)}
                              {displayedSignal === 'ADD_ALL' && (<div className="flex items-center lg:ml-3 bg-green-900/30 px-2 py-1 rounded border border-green-500/30"><div className="w-2 h-2 rounded-full bg-green-500 animate-pulse mr-2" /><span className="text-xs text-green-400 font-bold">建議基礎及加碼投資</span></div>)}
                              {displayedSignal === 'ADD_BASIC' && (<div className="flex items-center lg:ml-3 bg-green-900/30 px-2 py-1 rounded border border-green-500/30"><div className="w-2 h-2 rounded-full bg-green-500 animate-pulse mr-2" /><span className="text-xs text-green-400 font-bold">建議基礎投資</span></div>)}
                              {displayedSignal === 'ADD_BONUS' && (<div className="flex items-center lg:ml-3 bg-green-900/30 px-2 py-1 rounded border border-green-500/30"><div className="w-2 h-2 rounded-full bg-green-500 animate-pulse mr-2" /><span className="text-xs text-green-400 font-bold">建議加碼投資</span></div>)}
                              {displayedSignal === 'HOLD' && (<div className="flex items-center lg:ml-3 bg-yellow-900/30 px-2 py-1 rounded border border-yellow-500/30"><div className="w-2 h-2 rounded-full bg-yellow-500 animate-pulse mr-2" /><span className="text-xs text-yellow-400 font-bold">建議觀望</span></div>)}
                            </>
                          );
                        })()}
                      </div>
                      <div className="flex gap-2 flex-wrap">
                        {isAiSummarizing && (
                          <button onClick={() => { if (aiAbortControllerRef.current) aiAbortControllerRef.current.abort(); }} className="text-[10px] md:text-xs bg-red-900/50 hover:bg-red-900/80 text-red-200 border border-red-500/50 px-2 md:px-3 py-1.5 rounded flex items-center transition-colors shadow-sm"><XCircle className="w-3 h-3 mr-1" />中斷分析</button>
                        )}
                        {!isAiSummarizing && (
                          <div className="flex items-center gap-2 flex-wrap">
                            <select value={aiAnalysisType} onChange={(e) => setAiAnalysisType(e.target.value)} className="text-[10px] md:text-xs bg-slate-900 border border-slate-600 text-slate-300 rounded px-2 py-1.5 outline-none focus:border-blue-500 max-w-[150px] md:max-w-xs">
                              <option value="DEFAULT">綜合趨勢分析 (預設)</option>
                              <option value="STRATEGY_BACKTEST">回測交易策略</option>
                            </select>
                            <button 
                              onClick={() => {
                                const data = historicalData[`${selectedHistorySymbol}_${timeframe}`]; 
                                if (data && data.length > 0) { generateFullAnalysis(selectedHistorySymbol, data, true, etfExtraData[selectedHistorySymbol]?.prevClose, aiAnalysisType); }
                                else { setToast('無圖表資料，將重新抓取...'); fetchHistoricalData(selectedHistorySymbol, timeframe); } 
                              }} 
                              className="text-[10px] md:text-xs flex items-center transition-colors text-blue-300 hover:text-white bg-blue-600/40 hover:bg-blue-600 border border-blue-500/50 px-2.5 md:px-3 py-1.5 rounded shadow-sm font-medium"
                            >
                              <RefreshCw className="w-3 h-3 mr-1" />
                              {aiAnalysisType === 'STRATEGY_BACKTEST' ? (isCachedResult || aiDetail ? '重新回測' : '開始 AI 回測') : (isCachedResult || aiDetail || usedModel === '雲端自動排程' ? '重新分析並同步' : '開始 AI 分析')}
                            </button>
                            {aiAnalysisType === 'DEFAULT' && (
                              <button onClick={async () => { setToast('☁️ 正在從 Google 表單重新讀取 AI 分析報告...'); localStorage.removeItem('gemini_analysis_cache'); await fetchCloudReports(sheetUrl, reportSheetUrl, gasWebAppUrl); applyExistingReportForSymbol(selectedHistorySymbol); }} className="text-[10px] md:text-xs flex items-center transition-colors text-cyan-300 hover:text-white bg-cyan-900/40 hover:bg-cyan-700 border border-cyan-500/40 px-2.5 py-1.5 rounded shadow-sm"><Database className="w-3 h-3 mr-1" />讀取表單報告</button>
                            )}
                            {aiDetail && aiAnalysisType === 'DEFAULT' && (
                              <button onClick={() => { const assetInfo = tradableSymbols.find(t => t['標的'] === selectedHistorySymbol); syncReportToSheet(selectedHistorySymbol, assetInfo?.['名稱'] || selectedHistorySymbol, aiSignals[selectedHistorySymbol] || 'HOLD', aiSummary, aiDetail); }} disabled={isSyncingCloud} className="text-[10px] md:text-xs flex items-center transition-colors text-emerald-300 hover:text-white bg-emerald-900/40 hover:bg-emerald-700 border border-emerald-500/40 px-2.5 py-1.5 rounded shadow-sm disabled:opacity-50">{isSyncingCloud ? <Loader2 className="w-3 h-3 mr-1 animate-spin" /> : <Cloud className="w-3 h-3 mr-1" />}同步至表單</button>
                            )}
                          </div>
                        )}
                      </div>
                    </div>
                    <div className="bg-slate-900/50 rounded-lg p-4 md:p-5 border border-slate-700 shadow-inner min-h-[100px]">
                      {isAiSummarizing ? (
                        <div className="flex items-center text-slate-400 text-sm py-4"><Loader2 className="w-5 h-5 animate-spin mr-2" />{String(aiProgressMsg || 'AI 正在分析中...')}</div>
                      ) : (
                        <>
                          {aiSummary ? <div className="mb-4"><p className="text-slate-200 text-sm md:text-base font-medium leading-relaxed border-l-4 border-purple-500 pl-4 whitespace-pre-wrap">{String(aiSummary)}</p></div> : <div className="text-slate-500 text-sm py-4">暫無 AI 分析數據 (請點擊上方「開始 AI 分析」或「重新分析並同步」按鈕)</div>}
                          {aiDetail && (<div className={`pt-4 border-t border-slate-700/50 transition-all duration-300 ${isDetailExpanded ? 'block' : 'hidden'}`}><div className="prose prose-invert max-w-none text-slate-300 whitespace-pre-wrap leading-relaxed text-sm md:text-base">{String(aiDetail)}</div></div>)}
                        </>
                      )}
                    </div>
                  </div>
                  <div className="mt-4 bg-slate-800 rounded-xl border border-slate-700 shadow-lg p-4">
                    <div className="flex items-center justify-between cursor-pointer" onClick={() => setShowManualPatch(!showManualPatch)}>
                      <h4 className="text-sm font-semibold text-slate-300 flex items-center"><Edit className="w-4 h-4 mr-2 text-purple-400" /> 手動補齊 / 修正歷史 K 線 (支援開、高、低、收、量)</h4>
                      {showManualPatch ? <ChevronUp className="w-4 h-4 text-slate-400" /> : <ChevronDown className="w-4 h-4 text-slate-400" />}
                    </div>
                    {showManualPatch && (
                      <div className="mt-4 pt-4 border-t border-slate-700 space-y-4 animate-fade-in">
                        <p className="text-xs text-slate-400 leading-relaxed">若發現 Yahoo Finance 漏給特定日期的股價，可在此手動新增或覆寫完整 K 線並重新計算 MA、布林、KD、MACD、RSI 與 ATR(20)。</p>
                        <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-6 gap-3 items-end">
                          <div><label className="block text-[10px] text-slate-400 mb-1">日期 (必填)</label><input type="date" value={patchDate} onChange={(e)=>setPatchDate(e.target.value)} className="w-full bg-slate-900 border border-slate-600 text-white px-2.5 py-1.5 rounded text-xs" /></div>
                          <div><label className="block text-[10px] text-slate-400 mb-1">開盤價 (選填)</label><input type="number" step="0.01" value={patchOpen} onChange={(e)=>setPatchOpen(e.target.value)} className="w-full bg-slate-900 border border-slate-600 text-white px-2.5 py-1.5 rounded text-xs" placeholder="同收盤" /></div>
                          <div><label className="block text-[10px] text-slate-400 mb-1">最高價 (選填)</label><input type="number" step="0.01" value={patchHigh} onChange={(e)=>setPatchHigh(e.target.value)} className="w-full bg-slate-900 border border-slate-600 text-white px-2.5 py-1.5 rounded text-xs" placeholder="自動計算" /></div>
                          <div><label className="block text-[10px] text-slate-400 mb-1">最低價 (選填)</label><input type="number" step="0.01" value={patchLow} onChange={(e)=>setPatchLow(e.target.value)} className="w-full bg-slate-900 border border-slate-600 text-white px-2.5 py-1.5 rounded text-xs" placeholder="自動計算" /></div>
                          <div><label className="block text-[10px] text-yellow-400 mb-1 font-semibold">收盤價 (必填)</label><input type="number" step="0.01" value={patchPrice} onChange={(e)=>setPatchPrice(e.target.value)} className="w-full bg-slate-900 border border-yellow-500/50 text-white px-2.5 py-1.5 rounded text-xs" placeholder="例如: 150.5" /></div>
                          <div><label className="block text-[10px] text-slate-400 mb-1">成交量 (張/股)</label><input type="number" step="1" value={patchVolume} onChange={(e)=>setPatchVolume(e.target.value)} className="w-full bg-slate-900 border border-slate-600 text-white px-2.5 py-1.5 rounded text-xs" placeholder="選填" /></div>
                        </div>
                        <div className="flex justify-end"><button onClick={handleAddPatch} className="bg-purple-600 hover:bg-purple-700 text-white px-4 py-1.5 rounded text-xs font-medium transition-colors shadow-lg">新增 / 覆寫並重算指標</button></div>
                        {Object.keys(manualKLinesState[selectedHistorySymbol] || {}).length > 0 && (
                          <div className="mt-3 bg-slate-900 rounded-lg p-3 border border-slate-700/50">
                            <h5 className="text-[10px] text-slate-500 mb-2">已儲存的自訂 K 線資料：</h5>
                            <div className="flex flex-wrap gap-2">
                              {Object.entries(manualKLinesState[selectedHistorySymbol]).map(([d, val]) => {
                                const isObj = typeof val === 'object' && val !== null;
                                const labelStr = isObj ? `開:${val.open} 高:${val.high} 低:${val.low} 收:${val.close}${val.volume ? ` 量:${val.volume}` : ''}` : `收:${val}`;
                                return (
                                  <div key={d} className="flex items-center bg-slate-800 border border-slate-700 rounded px-2 py-1 text-xs shadow-sm">
                                    <span className="text-slate-300 mr-2">{String(d)}</span><span className="text-yellow-400 font-mono mr-2">{labelStr}</span>
                                    <button onClick={() => handleDeletePatch(d)} className="text-red-400 hover:text-red-300 transition-colors" title="移除"><XCircle className="w-3 h-3" /></button>
                                  </div>
                                );
                              })}
                            </div>
                          </div>
                        )}
                      </div>
                    )}
                  </div>
                </>
              ) : <div className="flex-1 flex items-center justify-center min-h-[400px] text-slate-500 bg-slate-800 border border-slate-700 rounded-xl">{historyError ? <span className="text-red-400">{String(historyError)}</span> : "請選擇左側標的以查看走勢"}</div>}
            </div>
          </div>
        )}
        {activeTab === 'holdings' && (
          <div className="space-y-4">
            <div className="flex justify-between items-center px-2">
              <h3 className="text-lg font-semibold text-white flex items-center"><FileText className="w-5 h-5 mr-2 text-blue-400" /> 持股明細表</h3>
              <div className="flex items-center gap-2">
              <button
                onClick={() => openTradeModal()}
                className="text-xs px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white font-semibold flex items-center gap-1 shadow transition-colors"
              >
              <PlusCircle className="w-3.5 h-3.5" />新增交易
              </button>
             <button onClick={() => fetchRealTimePrices(rawData, true)} className="text-xs flex items-center text-blue-400 hover:text-blue-300 transition-colors"><RefreshCw className={`w-3 h-3 mr-1 ${priceLoading ? 'animate-spin' : ''}`} />{priceLoading ? '更新中(強制)...' : '立即更新股價'}</button>
           </div>
            </div>
            <div className="block md:hidden space-y-4">
              <div className="bg-slate-800 p-3 rounded-lg border border-slate-700 flex items-center space-x-2 overflow-x-auto">
                <span className="text-xs text-slate-400 whitespace-nowrap">排序依據:</span>
                {[ { id: 'manual', label: '自訂' }, { id: '類別', label: '類別' }, { id: 'buyPrice', label: '成本' }, { id: 'profitLoss', label: '損益' }, { id: 'roi', label: '報酬' } ].map(opt => (<button key={opt.id} onClick={() => requestSort(opt.id)} className={`px-3 py-1 rounded text-xs border ${sortConfig.key === opt.id ? 'bg-blue-600 border-blue-500 text-white' : 'border-slate-600 text-slate-400'}`}>{String(opt.label)} {sortConfig.key === opt.id && (sortConfig.direction === 'asc' ? '↑' : '↓')}</button>))}
              </div>
              {sortedHoldings.map((row) => {
                const signal = aiSignals[row['標的']]; 
                const pureCode = getPureCode(row['標的']);
                const cloudRep = cloudReports[row['標的']] || cloudReports[pureCode];
                const settings = investmentSettings[row['標的']] || { type: 'CORE', isDCA: false, addon: 'PYRAMID', addon2: 'NONE', autoAnalyze: true }; 
                const profileId = resolveStrategyProfile(row['標的'], row['名稱'], row['類別'], settings);
                const profileMeta = STRATEGY_PROFILES[profileId];
                const isDCA = settings.isDCA; const addonLogic = settings.addon; const addon2Logic = settings.addon2; const autoAnalyze = settings.autoAnalyze !== false; 
                const rsState = rightSideStates[row['標的']];
                const assetType = detectAssetType(row['標的'], row['名稱'], row['類別']); const isBondETF = assetType === 'BOND_ETF'; const isBond = assetType === 'BOND'; const isETF = assetType === 'ETF'; const etfData = etfExtraData[row['標的']]; let premDisc = null;
                if (etfData && etfData.nav) { const price = row.isUS ? row.currentPriceRaw : row.currentPrice; if (price) premDisc = (price - etfData.nav) / etfData.nav; }
                const yieldVal = etfData && etfData.yield ? (etfData.yield < 1 ? etfData.yield * 100 : etfData.yield) : null;
                return (
                  <div key={row['標的']} className="bg-slate-800 p-4 rounded-xl border border-slate-700 shadow-md relative">
                    <div className="flex justify-between items-start mb-3">
                      <div>
                        <div className="flex items-center space-x-2 flex-wrap">
                          {signal?.includes('ADD') && <div className="w-2 h-2 rounded-full bg-green-500 animate-pulse mr-1" />}
                          {signal === 'SELL_ALL' && <div className="w-2.5 h-2.5 rounded-full bg-rose-500 animate-ping mr-1" />}
                          {signal === 'REDUCE' && <div className="w-2 h-2 rounded-full bg-red-500 animate-pulse mr-1" />}
                          {signal === 'HOLD' && <div className="w-2 h-2 rounded-full bg-yellow-500 animate-pulse mr-1" />}
                          <span className="text-lg font-bold text-white">{String(row['標的'])}</span>
                          <span className={`text-xs px-2 py-0.5 rounded ${CATEGORY_STYLES[row['類別']]?.badge || CATEGORY_STYLES['default'].badge}`}>{String(row['類別'])}</span>
                          {rsState?.pendingBuy && <span className="text-[10px] px-1.5 py-0.5 rounded bg-blue-900/70 border border-blue-400/50 text-blue-200">待買中</span>}
                          {premDisc !== null && (<span className={`text-[10px] px-1.5 py-0.5 rounded border ${premDisc > 0 ? 'bg-red-900/30 text-red-300 border-red-500/30' : 'bg-green-900/30 text-green-300 border-green-500/30'}`}>{premDisc > 0 ? '溢' : '折'} {Math.abs(premDisc * 100).toFixed(2)}%</span>)}
                        </div>
                        <div className="text-sm text-slate-400 mt-1">{String(row['名稱'])}</div>
                        {cloudRep && cloudRep.time && (<div className="mt-1.5 flex items-center text-[10px] text-blue-300 bg-blue-950/40 px-2 py-0.5 rounded border border-blue-500/30 w-fit"><Cloud className="w-3 h-3 mr-1 text-blue-400 shrink-0" /><span>雲端表單報告 ({cloudRep.time})</span></div>)}
                        {row.isCashDeposit ? (
                          <div className="mt-3 bg-emerald-950/40 border border-emerald-500/30 p-2 rounded-lg text-xs text-emerald-200 flex items-center justify-between">
                            <span>防禦資產（計入總資產與目標配置）</span>
                            <span className="font-mono text-[10px] text-emerald-300">免稅費</span>
                          </div>) : (
                          <div className="mt-3 bg-slate-700/50 p-2 rounded-lg space-y-2">
                            <div className="flex items-center justify-between gap-2">
                              <span className="text-xs text-slate-400">策略類型</span>
                              <select value={profileId} onChange={(e) => handleSettingChange(row['標的'], 'profile', e.target.value)} className={`text-xs px-2 py-0.5 rounded border focus:outline-none cursor-pointer bg-slate-800 ${profileMeta.color} ${profileMeta.border}`} onClick={(e) => e.stopPropagation()}>
                                <option value="MARKET_CORE">市值型核心</option>
                                <option value="BOND_CORE">債券型核心</option>
                                <option value="THEME_SATELLITE">主題型衛星</option>
                              </select>
                            </div>
                            <div className="flex items-center justify-between"><span className="text-xs text-slate-400 flex items-center"><Repeat className="w-3 h-3 mr-1" />定期定額</span><button onClick={(e) => { e.stopPropagation(); handleSettingChange(row['標的'], 'isDCA', !isDCA); }} className={`w-8 h-4 rounded-full transition-colors relative ${isDCA ? 'bg-green-500' : 'bg-slate-600'}`}><div className={`absolute top-0.5 left-0.5 w-3 h-3 bg-white rounded-full transition-transform ${isDCA ? 'translate-x-4' : 'translate-x-0'}`} /></button></div>
                            <div className="flex items-center justify-between"><span className="text-xs text-slate-400 flex items-center"><Bot className="w-3 h-3 mr-1 text-purple-400" />自動分析</span><button onClick={(e) => { e.stopPropagation(); handleSettingChange(row['標的'], 'autoAnalyze', !autoAnalyze); }} className={`w-8 h-4 rounded-full transition-colors relative ${autoAnalyze ? 'bg-purple-500' : 'bg-slate-600'}`}><div className={`absolute top-0.5 left-0.5 w-3 h-3 bg-white rounded-full transition-transform ${autoAnalyze ? 'translate-x-4' : 'translate-x-0'}`} /></button></div>
                            <div className="flex flex-col space-y-1 mt-1 border-t border-slate-600/50 pt-1">
                              <div className="flex items-center justify-between"><span className="text-[10px] text-slate-400 flex items-center"><Crosshair className="w-3 h-3 mr-1 text-blue-400" />加碼 1</span><select value={addonLogic} onChange={(e) => handleSettingChange(row['標的'], 'addon', e.target.value)} className="text-[10px] px-2 py-0.5 rounded border border-slate-600 bg-slate-800 text-slate-300 focus:outline-none max-w-[100px]" onClick={(e) => e.stopPropagation()}><option value="NONE">無</option><option value="PYRAMID">跌幅金字塔</option><option value="TECHNICAL">技術指標</option><option value="YIELD_MACRO">殖利率/總經</option></select></div>
                              <div className="flex items-center justify-between"><span className="text-[10px] text-slate-400 flex items-center"><PlusCircle className="w-3 h-3 mr-1 opacity-50" />加碼 2</span><select value={addon2Logic} onChange={(e) => handleSettingChange(row['標的'], 'addon2', e.target.value)} className="text-[10px] px-2 py-0.5 rounded border border-slate-600 bg-slate-800 text-slate-300 focus:outline-none max-w-[100px]" onClick={(e) => e.stopPropagation()}><option value="NONE">無 (None)</option><option value="PYRAMID">跌幅金字塔</option><option value="TECHNICAL">技術指標</option><option value="YIELD_MACRO">殖利率/總經</option></select></div>
                            </div>
                          </div>
                        )}
                      </div>
                      <div className="flex flex-col items-end"><span className={`text-lg font-bold ${(row.roi || 0) >= 0 ? 'text-red-500' : 'text-green-500'}`}>{formatPercent(row.roi)}</span><span className={`text-xs ${(row.profitLoss || 0) >= 0 ? 'text-red-400' : 'text-green-400'}`}>{(row.profitLoss || 0) > 0 ? '+' : ''}{formatCurrency(row.profitLoss)}</span></div>
                    </div>
                    <div className="grid grid-cols-2 gap-4 text-sm mb-3 border-t border-slate-700/50 pt-3">
                      <div><span className="text-slate-500 block text-xs">現價</span><span className="text-white font-medium">{row.isUS ? '$' : ''}{formatPrice(row.currentPriceRaw || row.currentPrice)} <span className="text-[10px] text-slate-500 ml-1 block">{row.priceSource ? `[${row.priceSource}] ` : ''}{String(row.priceDate || '')}</span></span></div>
                      <div><span className="text-slate-500 block text-xs">成本</span><span className="text-slate-300">{row.isUS ? '$' : ''}{formatPrice(row.buyPriceRaw || row.buyPrice)}</span></div>
                      <div><span className="text-slate-500 block text-xs">市值</span><span className="text-white">{formatCurrency(row.marketValue)}</span></div>
                      <div><span className="text-slate-500 block text-xs">股數</span><span className="text-slate-300">{String(row.shares.toLocaleString())}</span></div>
                      {(isETF || isBondETF) && (<div className="col-span-2 flex justify-between bg-slate-700/30 p-2 rounded"><span className="text-slate-400 text-xs">參考淨值</span><span className="text-slate-200 text-xs font-medium">{etfData?.nav ? `${formatPrice(etfData.nav)} ${etfData.navSource ? `(${etfData.navSource})` : ''}` : '查無資料'}</span></div>)}
                      {(isBond || isBondETF) && (<div className="col-span-2 flex justify-between bg-slate-700/30 p-2 rounded -mt-2"><span className="text-slate-400 text-xs">參考殖利率</span><span className="text-slate-200 text-xs font-medium">{yieldVal !== null ? `${yieldVal.toFixed(2)}% ${etfData?.yieldSource ? `(${etfData.yieldSource})` : ''}` : '查無資料'}</span></div>)}
                    </div>
                    <div className="flex items-center justify-between gap-2 pt-2 border-t border-slate-700/50">
                      {!row.isCashDeposit ? (
                        <button
                          onClick={(e) => {
                            e.stopPropagation();
                            setHoverIndex(null);
                            setSelectedHistorySymbol(row['標的']);
                            setTimeframe('1y_1d');
                            setActiveTab('history');
                            window.scrollTo({ top: 0, behavior: 'smooth' });
                          }}
                          className="flex-1 py-1.5 rounded bg-blue-600/80 hover:bg-blue-600 text-white text-xs font-medium flex items-center justify-center gap-1 transition-colors"
                        >
                          <LineIcon className="w-3.5 h-3.5" />查看走勢 / AI分析
                        </button>
                      ) : <span />}
                      <div className="flex items-center space-x-2">
                        <button onClick={(e) => { e.stopPropagation(); moveItem(row['標的'], -1); }} className="p-2 bg-slate-700 rounded hover:bg-slate-600 text-slate-300"><ArrowUp className="w-4 h-4" /></button>
                        <button onClick={(e) => { e.stopPropagation(); moveItem(row['標的'], 1); }} className="p-2 bg-slate-700 rounded hover:bg-slate-600 text-slate-300"><ArrowDown className="w-4 h-4" /></button>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
            <div className="hidden md:block bg-slate-800 rounded-xl border border-slate-700 shadow-lg"> 
              <div className="overflow-x-auto">
                <table className="min-w-full divide-y divide-slate-700">
                  <thead className="bg-slate-900/50">
                    <tr>
                      <th className="px-6 py-3 text-left text-xs font-medium text-slate-400 uppercase tracking-wider w-20">排序</th>
                      {[ { label: '標的代號', key: '標的' }, { label: '名稱/類別', key: '類別' }, { label: '參考淨值', key: 'nav' }, { label: '參考殖利率', key: 'yield' }, { label: '策略類型與設定', key: 'class' }, { label: '平均成本', key: 'buyPrice' }, { label: '現價', key: 'currentPrice' }, { label: '總股數', key: 'shares' }, { label: '總損益 (淨)', key: 'profitLoss' }, { label: '報酬率 (淨)', key: 'roi' } ].map(header => (
                        <th key={header.key} onClick={() => header.key !== 'class' && header.key !== 'nav' && header.key !== 'yield' && requestSort(header.key)} className={`px-6 py-3 text-xs font-medium text-slate-400 uppercase tracking-wider ${header.key !== 'class' && header.key !== 'nav' && header.key !== 'yield' ? 'cursor-pointer hover:text-white' : ''} transition-colors group ${['標的', '類別', 'nav', 'yield', 'class'].includes(header.key) ? 'text-left' : 'text-right'}`}><div className={`flex items-center ${['標的', '類別', 'nav', 'yield', 'class'].includes(header.key) ? 'justify-start' : 'justify-end'}`}>{String(header.label)}{header.key !== 'class' && header.key !== 'nav' && header.key !== 'yield' && <SortIcon columnKey={header.key} />}</div></th>
                      ))}
					  <th className="px-4 py-3 text-right text-xs font-medium text-slate-400 uppercase tracking-wider">操作</th>
                    </tr>
                  </thead>
                  <tbody className="bg-slate-800 divide-y divide-slate-700">
                    {sortedHoldings.map((row, index) => {
                      const signal = aiSignals[row['標的']]; const pureCode = getPureCode(row['標的']); const cloudRep = cloudReports[row['標的']] || cloudReports[pureCode];
                      const settings = investmentSettings[row['標的']] || { type: 'CORE', isDCA: false, addon: 'PYRAMID', addon2: 'NONE', autoAnalyze: true };
                      const profileId = resolveStrategyProfile(row['標的'], row['名稱'], row['類別'], settings);
                      const profileMeta = STRATEGY_PROFILES[profileId];
                      const rsState = rightSideStates[row['標的']];
                      const isDCA = settings.isDCA; const addonLogic = settings.addon; const addon2Logic = settings.addon2; const autoAnalyze = settings.autoAnalyze !== false;
                      const assetType = detectAssetType(row['標的'], row['名稱'], row['類別']); const isBondETF = assetType === 'BOND_ETF'; const isBond = assetType === 'BOND'; const isETF = assetType === 'ETF'; const etfData = etfExtraData[row['標的']]; let premDisc = null;
                      if ((isETF || isBondETF) && etfData && etfData.nav && row.isRealData) { const price = row.isUS ? row.currentPriceRaw : row.currentPrice; premDisc = (price - etfData.nav) / etfData.nav; }
                      const yieldVal = etfData && etfData.yield ? (etfData.yield < 1 ? etfData.yield * 100 : etfData.yield) : null;
                      return (
                        <tr key={row['標的']} className="hover:bg-slate-700/50 transition-colors">
                          <td className="px-6 py-4 whitespace-nowrap"><div className="flex flex-col space-y-1">{index > 0 && <button onClick={(e) => { e.stopPropagation(); moveItem(row['標的'], -1); }} className="p-1 rounded hover:bg-slate-600 text-slate-400 hover:text-white"><ArrowUp className="w-3 h-3" /></button>}{index < sortedHoldings.length - 1 && <button onClick={(e) => { e.stopPropagation(); moveItem(row['標的'], 1); }} className="p-1 rounded hover:bg-slate-600 text-slate-400 hover:text-white"><ArrowDown className="w-3 h-3" /></button>}</div></td>
                          <td className="px-6 py-4 whitespace-nowrap text-left">
                            <div className="text-sm text-white font-medium flex items-center">
                              {signal?.includes('ADD') && <div className="w-2 h-2 rounded-full bg-green-500 animate-pulse mr-2" title="AI建議: 加碼" />}
                              {signal === 'SELL_ALL' && <div className="w-2.5 h-2.5 rounded-full bg-rose-500 animate-ping mr-2" title="AI建議: 全數出清" />}
                              {signal === 'REDUCE' && <div className="w-2 h-2 rounded-full bg-red-500 animate-pulse mr-2" title="AI建議: 減碼" />}
                              {signal === 'HOLD' && <div className="w-2 h-2 rounded-full bg-yellow-500 animate-pulse mr-2" title="AI建議: 觀望" />}
                              {String(row['標的'])}{row.isRealData ? <Wifi className="w-3 h-3 ml-1 text-green-500" /> : !row.isCashDeposit && <WifiOff className="w-3 h-3 ml-1 text-slate-600" />}
                              {rsState?.pendingBuy && <span className="ml-1.5 text-[9px] px-1.5 py-0.5 rounded bg-blue-900/70 border border-blue-400/50 text-blue-200">待買中</span>}
                            </div>
                            <div className="text-xs text-slate-500">最近交易: {String(row['日期'])}</div>
                            {cloudRep && cloudRep.time && (<div className="mt-1 flex items-center text-[10px] text-blue-300 bg-blue-950/40 px-1.5 py-0.5 rounded border border-blue-500/30 w-fit"><Cloud className="w-2.5 h-2.5 mr-1 text-blue-400 shrink-0" /><span>雲端報告 ({cloudRep.time})</span></div>)}
                          </td>
                          <td className="px-6 py-4 whitespace-nowrap text-left"><div className="text-sm text-slate-200">{String(row['名稱'])}</div><div className="flex flex-wrap items-center gap-2 mt-1"><span className={`inline-flex items-center px-2 py-0.5 rounded text-xs font-medium ${CATEGORY_STYLES[row['類別']]?.badge || CATEGORY_STYLES['default'].badge}`}>{String(row['類別'])}</span></div></td>
                          <td className="px-6 py-4 whitespace-nowrap text-left">{ (isETF || isBondETF) ? ( etfData?.nav ? ( <div className="flex flex-col"><span className="text-sm text-slate-300 font-medium">{formatPrice(etfData.nav)} <span className="text-[10px] text-slate-500">{etfData.navSource ? `(${etfData.navSource})` : ''}</span></span>{premDisc !== null && (<span className={`text-[10px] mt-0.5 ${premDisc > 0 ? 'text-red-400' : 'text-green-400'}`}>{premDisc > 0 ? '溢價' : '折價'} {Math.abs(premDisc * 100).toFixed(2)}%</span>)}</div>) : <span className="text-xs text-slate-500">查無資料</span> ) : <span className="text-slate-600">-</span> }</td>
                          <td className="px-6 py-4 whitespace-nowrap text-left">{ (isBond || isBondETF) ? ( yieldVal !== null ? ( <span className="inline-flex items-center px-2 py-0.5 rounded text-xs font-medium bg-purple-900/30 text-purple-300 border border-purple-500/30" title={etfData.yieldSource}>{yieldVal.toFixed(2)}% <span className="ml-1 text-[8px] opacity-70">{etfData.yieldSource ? `(${etfData.yieldSource})` : ''}</span></span> ) : <span className="text-xs text-slate-500">查無資料</span> ) : <span className="text-slate-600">-</span> }</td>
                          <td className="px-6 py-4 whitespace-nowrap text-left">
                            {row.isCashDeposit ? (
                              <span className="inline-flex items-center px-2.5 py-1 rounded text-[11px] font-medium bg-emerald-950/60 border border-emerald-500/40 text-emerald-300">
                                現金／高利率定存（防禦水位）
                              </span>
                            ) : (
                              <div className="flex flex-col space-y-1">
                                <div className="flex items-center space-x-1.5">
                                  <select value={profileId} onChange={(e) => handleSettingChange(row['標的'], 'profile', e.target.value)} className={`text-[10px] px-2 py-0.5 rounded border focus:outline-none cursor-pointer bg-slate-800 ${profileMeta.color} ${profileMeta.border}`} onClick={(e) => e.stopPropagation()}>
                                    <option value="MARKET_CORE">市值型核心</option>
                                    <option value="BOND_CORE">債券型核心</option>
                                    <option value="THEME_SATELLITE">主題型衛星</option>
                                  </select>
                                  <button onClick={(e) => { e.stopPropagation(); handleSettingChange(row['標的'], 'isDCA', !isDCA); }} className={`px-2 py-0.5 rounded text-[10px] border transition-colors ${isDCA ? 'bg-green-900/50 border-green-500 text-green-400' : 'bg-slate-800 border-slate-600 text-slate-500'}`}>{isDCA ? 'DCA:ON' : 'DCA:OFF'}</button>
                                  <button onClick={(e) => { e.stopPropagation(); handleSettingChange(row['標的'], 'autoAnalyze', !autoAnalyze); }} className={`px-2 py-0.5 rounded text-[10px] border transition-colors flex items-center ${autoAnalyze ? 'bg-purple-900/50 border-purple-500 text-purple-300' : 'bg-slate-800 border-slate-600 text-slate-500'}`}><Bot className="w-2.5 h-2.5 mr-1" />{autoAnalyze ? '自動:ON' : '自動:OFF'}</button>
                                </div>
                                <div className="flex items-center space-x-1 pt-1 border-t border-slate-700/50"><span className="text-[10px] text-slate-500 w-8">加碼1:</span><select value={addonLogic} onChange={(e) => handleSettingChange(row['標的'], 'addon', e.target.value)} className="text-[10px] px-1 py-0.5 rounded border border-slate-600 bg-slate-800 text-slate-300 flex-1" onClick={(e) => e.stopPropagation()}><option value="NONE">無</option><option value="PYRAMID">跌幅金字塔</option><option value="TECHNICAL">技術指標</option><option value="YIELD_MACRO">殖利率/總經</option></select></div>
                                <div className="flex items-center space-x-1"><span className="text-[10px] text-slate-500 w-8">加碼2:</span><select value={addon2Logic} onChange={(e) => handleSettingChange(row['標的'], 'addon2', e.target.value)} className="text-[10px] px-2 py-0.5 rounded border border-slate-600 bg-slate-800 text-slate-300 flex-1" onClick={(e) => e.stopPropagation()}><option value="NONE">無 (None)</option><option value="PYRAMID">跌幅金字塔</option><option value="TECHNICAL">技術指標</option><option value="YIELD_MACRO">殖利率/總經</option></select></div>
                              </div>
                            )}
                          </td>
                          <td className="px-6 py-4 whitespace-nowrap text-right text-sm text-slate-300">{formatPrice(row.buyPriceRaw || row.buyPrice)}</td>
                          <td className="px-6 py-4 whitespace-nowrap text-right text-sm font-bold text-yellow-400">{formatPrice(row.currentPriceRaw || row.currentPrice)}<div className="text-[10px] text-slate-500 font-normal mt-0.5">{row.priceSource ? `[${row.priceSource}] ` : ''}{String(row.priceDate || '')}</div></td>
                          <td className="px-6 py-4 whitespace-nowrap text-right text-sm text-slate-300">{String(row.shares.toLocaleString())}</td>
                          <td className="px-6 py-4 whitespace-nowrap text-right text-sm font-bold relative group">
                            <span className={`cursor-help border-b border-dotted ${(row.profitLoss || 0) >= 0 ? 'text-red-500 border-red-500' : 'text-green-500 border-green-500'}`}>{(row.profitLoss || 0) > 0 ? '+' : ''}{formatCurrency(row.profitLoss)}</span>
                            <div className={`absolute right-0 z-50 w-56 p-3 bg-slate-700 border border-slate-600 rounded-lg shadow-xl text-left pointer-events-none hidden group-hover:block ${index < 2 ? 'top-full mt-2' : 'bottom-full mb-2'}`}>
                              <div className="text-xs text-slate-400 mb-2 font-semibold border-b border-slate-600 pb-1">損益結構 (Net P/L)</div>
                              <div className="space-y-1"><div className="flex justify-between text-xs"><span className="text-slate-300">總成本:</span><span className="text-white font-medium">{formatCurrency(row.costBasis)}</span></div><div className="flex justify-between text-xs"><span className="text-slate-300">總市值:</span><span className="text-yellow-400 font-medium">{formatCurrency(row.marketValue)}</span></div><div className="flex justify-between text-xs pt-1 border-t border-slate-600/50"><span className="text-slate-400">帳面損益:</span><span className={(row.grossProfit || 0) >= 0 ? 'text-red-300' : 'text-green-300'}>{formatCurrency(row.grossProfit)}</span></div><div className="flex justify-between text-xs"><span className="text-slate-400">預估手續費:</span><span className="text-slate-300">-{formatCurrency(row.estimateFee)}</span></div><div className="flex justify-between text-xs"><span className="text-slate-400">預估稅金:</span><span className="text-slate-300">-{formatCurrency(row.estimateTax)}</span></div></div>
                            </div>
                          </td>
						  <td className={`px-6 py-4 whitespace-nowrap text-right text-sm font-bold ${(row.roi || 0) >= 0 ? 'text-red-500' : 'text-green-500'}`}>{formatPercent(row.roi)}</td>
                          <td className="px-4 py-4 whitespace-nowrap text-right">
                            {!row.isCashDeposit ? (
                              <button
                                onClick={(e) => {
                                  e.stopPropagation();
                                  setHoverIndex(null);
                                  setSelectedHistorySymbol(row['標的']);
                                  setTimeframe('1y_1d');
                                  setActiveTab('history');
                                  window.scrollTo({ top: 0, behavior: 'smooth' });
                                }}
                                className="px-2.5 py-1.5 rounded bg-blue-600/80 hover:bg-blue-600 text-white text-xs font-medium inline-flex items-center gap-1 transition-colors shadow-sm"
                              >
                                <LineIcon className="w-3.5 h-3.5" />走勢 / AI
                              </button>
                            ) : (
                              <span className="text-slate-600 text-xs">-</span>
                            )}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </div>
			{/* V58.2 觀察名單管理與策略設定區塊 (不計入資產總覽與報酬率) */}
            <div className="mt-8 bg-slate-800/90 rounded-xl border border-cyan-500/40 shadow-lg p-4 md:p-5 space-y-4">
              <div className="flex flex-col md:flex-row md:items-center justify-between gap-2 border-b border-slate-700 pb-3">
                <div>
                  <h4 className="text-base md:text-lg font-bold text-white flex items-center gap-2">
                    <Target className="w-5 h-5 text-cyan-400" />
                    觀察名單 (Watchlist) — 策略監控與雲端自動投資評估
                  </h4>
                  <p className="text-xs text-slate-400 mt-0.5">
                    名單內標的不計入資產總值，但可獨立設定策略類型、定期定額、加碼條件與自動分析；系統與 Google 表單排程（08:30 / 12:00）將自動分析是否適合進場投資。
                  </p>
                </div>
                <span className="text-xs font-mono px-2.5 py-1 rounded bg-cyan-950/70 border border-cyan-500/40 text-cyan-300 self-start md:self-auto">
                  追蹤中：{watchlistHoldings.length} 檔
                </span>
              </div>

              {/* 新增觀察標的表單 */}
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-12 gap-2.5 items-end bg-slate-900/60 p-3 rounded-lg border border-slate-700/80">
                <div className="lg:col-span-3">
                  <label className="block text-[11px] text-slate-400 mb-1">標的代號 (必填)</label>
                  <input
                    type="text"
                    value={newWatchSymbol}
                    onChange={(e) => setNewWatchSymbol(e.target.value)}
                    onKeyDown={(e) => { if (e.key === 'Enter') handleAddWatchlistItem(); }}
                    placeholder="如 2330.TW / 00679B.TWO / NVDA"
                    className="w-full bg-slate-800 border border-slate-600 rounded px-2.5 py-1.5 text-xs text-white focus:outline-none focus:border-cyan-400"
                  />
                </div>
                <div className="lg:col-span-3">
                  <label className="block text-[11px] text-slate-400 mb-1">名稱 (選填)</label>
                  <input
                    type="text"
                    value={newWatchName}
                    onChange={(e) => setNewWatchName(e.target.value)}
                    onKeyDown={(e) => { if (e.key === 'Enter') handleAddWatchlistItem(); }}
                    placeholder="如 台積電 / 輝達"
                    className="w-full bg-slate-800 border border-slate-600 rounded px-2.5 py-1.5 text-xs text-white focus:outline-none focus:border-cyan-400"
                  />
                </div>
                <div className="lg:col-span-2">
                  <label className="block text-[11px] text-slate-400 mb-1">類別</label>
                  <select
                    value={newWatchCategory}
                    onChange={(e) => {
                      const cat = e.target.value;
                      setNewWatchCategory(cat);
                      if (cat === '債券') setNewWatchProfile('BOND_CORE');
                      else if (newWatchProfile === 'BOND_CORE') setNewWatchProfile('MARKET_CORE');
                    }}
                    className="w-full bg-slate-800 border border-slate-600 rounded px-2.5 py-1.5 text-xs text-white focus:outline-none focus:border-cyan-400"
                  >
                    <option value="股票">股票</option>
                    <option value="債券">債券</option>
                  </select>
                </div>
                <div className="lg:col-span-2">
                  <label className="block text-[11px] text-slate-400 mb-1">預設策略類型</label>
                  <select
                    value={newWatchProfile}
                    onChange={(e) => setNewWatchProfile(e.target.value)}
                    className="w-full bg-slate-800 border border-slate-600 rounded px-2.5 py-1.5 text-xs text-white focus:outline-none focus:border-cyan-400"
                  >
                    <option value="MARKET_CORE">市值型核心</option>
                    <option value="BOND_CORE">債券型核心</option>
                    <option value="THEME_SATELLITE">主題型衛星</option>
                  </select>
                </div>
                <div className="lg:col-span-2">
                  <button
                    onClick={handleAddWatchlistItem}
                    className="w-full bg-cyan-600 hover:bg-cyan-500 text-white px-3 py-1.5 rounded text-xs font-semibold flex items-center justify-center gap-1 transition-colors shadow"
                  >
                    <PlusCircle className="w-3.5 h-3.5" />
                    加入觀察名單
                  </button>
                </div>
              </div>

              {/* 觀察名單清單 (手機卡片 + 桌機表格) */}
              {watchlistHoldings.length === 0 ? (
                <div className="text-center py-6 text-xs text-slate-500 bg-slate-900/40 rounded-lg border border-dashed border-slate-700">
                  目前尚未新增觀察標的。請於上方輸入標的代號（台股請加 .TW 或 .TWO，美股直接輸入代號），即可同步至 Google 表單「AI_觀察名單」並納入每日自動分析。
                </div>
              ) : (
                <>
                  {/* 手機版觀察卡片 */}
                  <div className="block md:hidden space-y-3">
                    {watchlistHoldings.map((row) => {
                      const signal = aiSignals[row['標的']];
                      const pureCode = getPureCode(row['標的']);
                      const cloudRep = cloudReports[row['標的']] || cloudReports[pureCode];
                      const settings = investmentSettings[row['標的']] || { type: 'CORE', isDCA: false, addon: 'PYRAMID', addon2: 'NONE', autoAnalyze: true };
                      const profileId = resolveStrategyProfile(row['標的'], row['名稱'], row['類別'], settings);
                      const profileMeta = STRATEGY_PROFILES[profileId];
                      const isDCA = settings.isDCA;
                      const addonLogic = settings.addon;
                      const addon2Logic = settings.addon2;
                      const autoAnalyze = settings.autoAnalyze !== false;
                      return (
                        <div key={row['標的']} className="bg-slate-900/70 p-3.5 rounded-xl border border-slate-700 space-y-2.5">
                          <div className="flex justify-between items-start gap-2">
                            <div>
                              <div className="flex items-center gap-1.5 flex-wrap">
                                {signal?.includes('ADD') && <div className="w-2 h-2 rounded-full bg-green-500 animate-pulse" />}
                                {signal === 'HOLD' && <div className="w-2 h-2 rounded-full bg-yellow-500 animate-pulse" />}
                                <span className="font-bold text-white text-base">{String(row['標的'])}</span>
                                <span className="text-[10px] px-1.5 py-0.5 rounded bg-cyan-950/80 border border-cyan-500/50 text-cyan-300">觀察中</span>
                                {row.isAlreadyHeld && <span className="text-[10px] px-1.5 py-0.5 rounded bg-emerald-950/80 border border-emerald-500/50 text-emerald-300">已轉持倉</span>}
                              </div>
                              <div className="text-xs text-slate-400 mt-0.5">{String(row['名稱'])}</div>
                            </div>
                            <div className="text-right">
                              <div className="text-base font-bold font-mono text-yellow-400">
                                {row.isRealData ? `${row.isUS ? '$' : ''}${formatPrice(row.currentPriceRaw)}` : '--'}
                              </div>
                              {row.changePct != null && (
                                <div className={`text-[11px] font-mono ${row.changePct >= 0 ? 'text-red-400' : 'text-green-400'}`}>
                                  {row.changePct >= 0 ? '+' : ''}{formatPercent(row.changePct)}
                                </div>
                              )}
                            </div>
                          </div>

                          <div className="bg-slate-800/80 p-2 rounded-lg space-y-1.5">
                            <div className="flex items-center justify-between gap-2">
                              <span className="text-xs text-slate-400">策略類型</span>
                              <select value={profileId} onChange={(e) => handleSettingChange(row['標的'], 'profile', e.target.value)} className={`text-xs px-2 py-0.5 rounded border bg-slate-900 ${profileMeta.color} ${profileMeta.border}`}>
                                <option value="MARKET_CORE">市值型核心</option>
                                <option value="BOND_CORE">債券型核心</option>
                                <option value="THEME_SATELLITE">主題型衛星</option>
                              </select>
                            </div>
                            <div className="flex items-center justify-between">
                              <span className="text-xs text-slate-400 flex items-center"><Repeat className="w-3 h-3 mr-1" />定期定額</span>
                              <button onClick={() => handleSettingChange(row['標的'], 'isDCA', !isDCA)} className={`w-8 h-4 rounded-full transition-colors relative ${isDCA ? 'bg-green-500' : 'bg-slate-600'}`}><div className={`absolute top-0.5 left-0.5 w-3 h-3 bg-white rounded-full transition-transform ${isDCA ? 'translate-x-4' : 'translate-x-0'}`} /></button>
                            </div>
                            <div className="flex items-center justify-between">
                              <span className="text-xs text-slate-400 flex items-center"><Bot className="w-3 h-3 mr-1 text-purple-400" />自動分析</span>
                              <button onClick={() => handleSettingChange(row['標的'], 'autoAnalyze', !autoAnalyze)} className={`w-8 h-4 rounded-full transition-colors relative ${autoAnalyze ? 'bg-purple-500' : 'bg-slate-600'}`}><div className={`absolute top-0.5 left-0.5 w-3 h-3 bg-white rounded-full transition-transform ${autoAnalyze ? 'translate-x-4' : 'translate-x-0'}`} /></button>
                            </div>
                            <div className="flex items-center justify-between pt-1 border-t border-slate-700/60">
                              <span className="text-[10px] text-slate-400">加碼 1</span>
                              <select value={addonLogic} onChange={(e) => handleSettingChange(row['標的'], 'addon', e.target.value)} className="text-[10px] px-2 py-0.5 rounded border border-slate-600 bg-slate-900 text-slate-300"><option value="NONE">無</option><option value="PYRAMID">跌幅金字塔</option><option value="TECHNICAL">技術指標</option><option value="YIELD_MACRO">殖利率/總經</option></select>
                            </div>
                            <div className="flex items-center justify-between">
                              <span className="text-[10px] text-slate-400">加碼 2</span>
                              <select value={addon2Logic} onChange={(e) => handleSettingChange(row['標的'], 'addon2', e.target.value)} className="text-[10px] px-2 py-0.5 rounded border border-slate-600 bg-slate-900 text-slate-300"><option value="NONE">無 (None)</option><option value="PYRAMID">跌幅金字塔</option><option value="TECHNICAL">技術指標</option><option value="YIELD_MACRO">殖利率/總經</option></select>
                            </div>
                          </div>

                          {cloudRep?.summary && (
                            <div className="text-[11px] text-slate-300 bg-slate-800/70 p-2 rounded border border-slate-700/70 line-clamp-2">
                              <span className="text-blue-300 font-semibold mr-1">[{signal || 'HOLD'}]</span>{cloudRep.summary}
                            </div>
                          )}

                          <div className="flex items-center justify-between gap-2 pt-1">
                            <button
                              onClick={() => {
                                setHoverIndex(null);
                                setSelectedHistorySymbol(row['標的']);
                                setTimeframe('1y_1d');
                                setActiveTab('history');
                                window.scrollTo({ top: 0, behavior: 'smooth' });
                              }}
                              className="flex-1 py-1.5 rounded bg-blue-600/80 hover:bg-blue-600 text-white text-xs font-medium flex items-center justify-center gap-1 transition-colors"
                            >
                              <LineIcon className="w-3.5 h-3.5" />查看走勢 / AI分析
                            </button>
							<button
                              onClick={() => openTradeModal({ symbol: row['標的'], name: row['名稱'], category: row['類別'], sourceMode: 'WATCHLIST', direction: '買入' })}
                              className="px-3 py-1.5 rounded bg-emerald-600/90 hover:bg-emerald-500 text-white text-xs font-medium flex items-center gap-1"
                            >
                            <PlusCircle className="w-3.5 h-3.5" />記帳
                            </button>
                            <button
                              onClick={() => handleRemoveWatchlistItem(row['標的'])}
                              className="px-3 py-1.5 rounded bg-rose-950/70 hover:bg-rose-900 border border-rose-500/40 text-rose-300 text-xs flex items-center gap-1"
                            >
                              <Trash2 className="w-3.5 h-3.5" />移除
                            </button>
                          </div>
                        </div>
                      );
                    })}
                  </div>

                  {/* 桌機版觀察表格 */}
                  <div className="hidden md:block overflow-x-auto rounded-lg border border-slate-700">
                    <table className="min-w-full divide-y divide-slate-700">
                      <thead className="bg-slate-900/70">
                        <tr>
                          <th className="px-4 py-2.5 text-left text-xs font-medium text-slate-400">觀察標的</th>
                          <th className="px-4 py-2.5 text-left text-xs font-medium text-slate-400">名稱 / 類別</th>
                          <th className="px-4 py-2.5 text-left text-xs font-medium text-slate-400">策略類型與設定</th>
                          <th className="px-4 py-2.5 text-right text-xs font-medium text-slate-400">即時現價 / 漲跌</th>
                          <th className="px-4 py-2.5 text-left text-xs font-medium text-slate-400">AI 投資評估摘要</th>
                          <th className="px-4 py-2.5 text-right text-xs font-medium text-slate-400">操作</th>
                        </tr>
                      </thead>
                      <tbody className="bg-slate-800/70 divide-y divide-slate-700">
                        {watchlistHoldings.map((row) => {
                          const signal = aiSignals[row['標的']];
                          const pureCode = getPureCode(row['標的']);
                          const cloudRep = cloudReports[row['標的']] || cloudReports[pureCode];
                          const settings = investmentSettings[row['標的']] || { type: 'CORE', isDCA: false, addon: 'PYRAMID', addon2: 'NONE', autoAnalyze: true };
                          const profileId = resolveStrategyProfile(row['標的'], row['名稱'], row['類別'], settings);
                          const profileMeta = STRATEGY_PROFILES[profileId];
                          const isDCA = settings.isDCA;
                          const addonLogic = settings.addon;
                          const addon2Logic = settings.addon2;
                          const autoAnalyze = settings.autoAnalyze !== false;
                          return (
                            <tr key={row['標的']} className="hover:bg-slate-700/40 transition-colors">
                              <td className="px-4 py-3 whitespace-nowrap">
                                <div className="flex items-center gap-1.5">
                                  {signal?.includes('ADD') && <div className="w-2 h-2 rounded-full bg-green-500 animate-pulse" title="AI建議: 評估進場" />}
                                  {signal === 'HOLD' && <div className="w-2 h-2 rounded-full bg-yellow-500 animate-pulse" title="AI建議: 觀望" />}
                                  <span className="text-sm font-bold text-white">{String(row['標的'])}</span>
                                  {row.isRealData ? <Wifi className="w-3 h-3 text-green-500" /> : <WifiOff className="w-3 h-3 text-slate-600" />}
                                </div>
                                <div className="flex items-center gap-1.5 mt-1">
                                  <span className="text-[10px] px-1.5 py-0.5 rounded bg-cyan-950/70 border border-cyan-500/40 text-cyan-300">觀察中</span>
                                  {row.isAlreadyHeld && <span className="text-[10px] px-1.5 py-0.5 rounded bg-emerald-950/70 border border-emerald-500/40 text-emerald-300">已轉持倉</span>}
                                </div>
                              </td>
                              <td className="px-4 py-3 whitespace-nowrap">
                                <div className="text-sm text-slate-200">{String(row['名稱'])}</div>
                                <span className={`inline-flex items-center px-2 py-0.5 rounded text-xs font-medium mt-1 ${CATEGORY_STYLES[row['類別']]?.badge || CATEGORY_STYLES['default'].badge}`}>{String(row['類別'])}</span>
                              </td>
                              <td className="px-4 py-3 whitespace-nowrap">
                                <div className="flex flex-col space-y-1">
                                  <div className="flex items-center space-x-1.5">
                                    <select value={profileId} onChange={(e) => handleSettingChange(row['標的'], 'profile', e.target.value)} className={`text-[10px] px-2 py-0.5 rounded border focus:outline-none cursor-pointer bg-slate-800 ${profileMeta.color} ${profileMeta.border}`}>
                                      <option value="MARKET_CORE">市值型核心</option>
                                      <option value="BOND_CORE">債券型核心</option>
                                      <option value="THEME_SATELLITE">主題型衛星</option>
                                    </select>
                                    <button onClick={() => handleSettingChange(row['標的'], 'isDCA', !isDCA)} className={`px-2 py-0.5 rounded text-[10px] border transition-colors ${isDCA ? 'bg-green-900/50 border-green-500 text-green-400' : 'bg-slate-800 border-slate-600 text-slate-500'}`}>{isDCA ? 'DCA:ON' : 'DCA:OFF'}</button>
                                    <button onClick={() => handleSettingChange(row['標的'], 'autoAnalyze', !autoAnalyze)} className={`px-2 py-0.5 rounded text-[10px] border transition-colors flex items-center ${autoAnalyze ? 'bg-purple-900/50 border-purple-500 text-purple-300' : 'bg-slate-800 border-slate-600 text-slate-500'}`}><Bot className="w-2.5 h-2.5 mr-1" />{autoAnalyze ? '自動:ON' : '自動:OFF'}</button>
                                  </div>
                                  <div className="flex items-center space-x-1 pt-1 border-t border-slate-700/50">
                                    <span className="text-[10px] text-slate-500 w-8">加碼1:</span>
                                    <select value={addonLogic} onChange={(e) => handleSettingChange(row['標的'], 'addon', e.target.value)} className="text-[10px] px-1 py-0.5 rounded border border-slate-600 bg-slate-800 text-slate-300 flex-1"><option value="NONE">無</option><option value="PYRAMID">跌幅金字塔</option><option value="TECHNICAL">技術指標</option><option value="YIELD_MACRO">殖利率/總經</option></select>
                                  </div>
                                  <div className="flex items-center space-x-1">
                                    <span className="text-[10px] text-slate-500 w-8">加碼2:</span>
                                    <select value={addon2Logic} onChange={(e) => handleSettingChange(row['標的'], 'addon2', e.target.value)} className="text-[10px] px-2 py-0.5 rounded border border-slate-600 bg-slate-800 text-slate-300 flex-1"><option value="NONE">無 (None)</option><option value="PYRAMID">跌幅金字塔</option><option value="TECHNICAL">技術指標</option><option value="YIELD_MACRO">殖利率/總經</option></select>
                                  </div>
                                </div>
                              </td>
                              <td className="px-4 py-3 whitespace-nowrap text-right">
                                <div className="text-sm font-bold font-mono text-yellow-400">
                                  {row.isRealData ? `${row.isUS ? '$' : ''}${formatPrice(row.currentPriceRaw)}` : '--'}
                                </div>
                                {row.changePct != null && (
                                  <div className={`text-[11px] font-mono ${row.changePct >= 0 ? 'text-red-400' : 'text-green-400'}`}>
                                    {row.changePct >= 0 ? '+' : ''}{formatPercent(row.changePct)}
                                  </div>
                                )}
                                <div className="text-[10px] text-slate-500">{row.priceSource ? `[${row.priceSource}] ` : ''}{String(row.priceDate || '')}</div>
                              </td>
                              <td className="px-4 py-3 max-w-xs">
                                {cloudRep ? (
                                  <div className="space-y-1">
                                    <div className="flex items-center gap-1.5 text-[10px] text-blue-300">
                                      <Cloud className="w-3 h-3 shrink-0" />
                                      <span>{cloudRep.time || '最新'}</span>
                                      <span className={`px-1.5 py-0.5 rounded font-bold ${signal?.includes('ADD') ? 'bg-green-900/60 text-green-300' : 'bg-amber-900/60 text-amber-300'}`}>{signal || 'HOLD'}</span>
                                    </div>
                                    <p className="text-xs text-slate-300 line-clamp-2">{cloudRep.summary}</p>
                                  </div>
                                ) : (
                                  <span className="text-xs text-slate-500">尚未分析（可點擊右側按鈕或待雲端排程）</span>
                                )}
                              </td>
                              <td className="px-4 py-3 whitespace-nowrap text-right">
                                <div className="flex items-center justify-end gap-2">
                                  <button
                                    onClick={() => {
                                      setHoverIndex(null);
                                      setSelectedHistorySymbol(row['標的']);
                                      setTimeframe('1y_1d');
                                      setActiveTab('history');
                                      window.scrollTo({ top: 0, behavior: 'smooth' });
                                    }}
                                    className="px-2.5 py-1.5 rounded bg-blue-600/80 hover:bg-blue-600 text-white text-xs font-medium flex items-center gap-1 transition-colors shadow-sm"
                                  >
                                    <LineIcon className="w-3.5 h-3.5" />走勢 / AI
                                  </button>
								  <button
                                   onClick={() => openTradeModal({ symbol: row['標的'], name: row['名稱'], category: row['類別'], sourceMode: 'WATCHLIST', direction: '買入' })}
                                   className="px-2.5 py-1.5 rounded bg-emerald-600/90 hover:bg-emerald-500 text-white text-xs font-medium flex items-center gap-1 shadow-sm"
                                  >
                                  <PlusCircle className="w-3.5 h-3.5" />記帳
                                  </button>
                                  <button
                                    onClick={() => handleRemoveWatchlistItem(row['標的'])}
                                    className="p-1.5 rounded bg-rose-950/70 hover:bg-rose-900 border border-rose-500/40 text-rose-300"
                                    title="移出觀察名單"
                                  >
                                    <Trash2 className="w-3.5 h-3.5" />
                                  </button>
                                </div>
                              </td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>
                </>
              )}
            </div>
          </div>
        )}
        {activeTab === 'config' && (
          <div className="max-w-2xl mx-auto bg-slate-800 p-8 rounded-xl border border-slate-700 shadow-lg mb-20">
            <h2 className="text-2xl font-bold text-white mb-6 flex items-center"><Settings className="w-6 h-6 mr-3 text-blue-500" /> 資料來源設定 </h2>
            <div className="space-y-4">
              <div>
                <label className="block text-sm font-medium text-slate-300 mb-2">Google Sheets CSV 連結</label>
                <div className="flex rounded-md shadow-sm"><input type="text" value={sheetUrl} onChange={(e) => setSheetUrl(e.target.value)} placeholder="https://docs.google.com/spreadsheets/d/.../pub?output=csv" className="flex-1 min-w-0 block w-full px-4 py-3 rounded-md bg-slate-900 border border-slate-600 text-white focus:ring-blue-500 focus:border-blue-500 sm:text-sm" /></div>
              </div>
              <div className="pt-4 border-t border-slate-700">
                <h4 className="text-sm font-semibold text-slate-300 mb-4 flex items-center"><Calculator className="w-4 h-4 mr-2" /> 交易成本設定</h4>
                <div><label className="block text-xs text-slate-400 mb-1">手續費折扣 (例如 6折請輸入 0.6)</label><input type="number" step="0.01" min="0" max="1" value={feeDiscount} onChange={(e) => setFeeDiscount(parseFloat(e.target.value))} className="w-24 px-3 py-2 rounded-md bg-slate-900 border border-slate-600 text-white text-sm" /><span className="text-xs text-slate-500 ml-2">目前設定: {feeDiscount === 1 ? '無折扣' : `${(feeDiscount * 10).toFixed(1)} 折`}</span></div>
              </div>
              <div className="pt-4 border-t border-slate-700">
                <label className="block text-sm font-medium text-slate-300 mb-2">Google Gemini API Key (AI 分析用)</label>
                <input type="password" value={geminiApiKey} onChange={(e) => setGeminiApiKey(e.target.value)} placeholder="請輸入 API Key (例如: AIzaSy...)" className="flex-1 min-w-0 block w-full px-4 py-3 rounded-md bg-slate-900 border border-slate-600 text-white sm:text-sm" />
              </div>
              <div className="pt-4 border-t border-slate-700">
                <label className="block text-sm font-medium text-slate-300 mb-2">自訂 Proxy 伺服器 (選填)</label>
                <input type="text" value={customProxyUrl} onChange={(e) => setCustomProxyUrl(e.target.value)} placeholder="例如: https://my-worker.workers.dev" className="flex-1 min-w-0 block w-full px-4 py-3 rounded-md bg-slate-900 border border-slate-600 text-white sm:text-sm" />
              </div>
              <div className="mt-4">
                <label className="block text-sm font-medium text-slate-300 mb-2">選擇 AI 模型</label>
                <div className="flex gap-2 items-center"><Cpu className="w-5 h-5 text-slate-400" /><select value={selectedModel} onChange={(e) => setSelectedModel(e.target.value)} className="flex-1 px-4 py-2 rounded-md bg-slate-900 border border-slate-600 text-white sm:text-sm">{AVAILABLE_MODELS.map(model => (<option key={model.id} value={model.id}>{String(model.name)}</option>))}</select></div>
              </div>
              <div className="pt-4 border-t border-slate-700 mt-4">
                <h4 className="text-sm font-semibold text-slate-300 mb-2 flex items-center"><Cloud className="w-4 h-4 mr-2 text-blue-400" /> 雲端自動排程與表單雙向同步</h4>
                <div className="mb-4 flex items-center justify-between bg-slate-900/50 p-3 rounded-md border border-slate-600">
                  <div>
                    <label className="block text-sm font-medium text-slate-300">啟用網頁端背景定時分析</label>
                    <p className="text-[10px] text-slate-500 mt-1">每日 08:30 與 12:00 自動執行。若已部署 GAS 雲端腳本，建議<span className="text-yellow-400 font-bold ml-1">關閉</span>此項。</p>
                  </div>
                  <button onClick={() => { const newVal = !enableWebAutoAnalysis; setEnableWebAutoAnalysis(newVal); localStorage.setItem('enable_web_auto_analysis', String(newVal)); setToast(newVal ? "✅ 已啟用網頁端定時分析" : "⏸️ 已關閉網頁端定時分析，交由雲端 GAS 執行"); }} className={`w-12 h-6 rounded-full transition-colors relative flex-shrink-0 ${enableWebAutoAnalysis ? 'bg-blue-600' : 'bg-slate-600'}`}><div className={`absolute top-1 left-1 w-4 h-4 bg-white rounded-full transition-transform ${enableWebAutoAnalysis ? 'translate-x-6' : 'translate-x-0'}`} /></button>
                </div>
                <div className="mb-3"><label className="block text-xs text-slate-400 mb-1">「AI_分析報告」分頁 CSV 連結 或 試算表共用連結</label><input type="text" value={reportSheetUrl} onChange={(e) => setReportSheetUrl(e.target.value)} placeholder="貼上「AI_分析報告」CSV 網址或一般分享網址" className="w-full px-4 py-2.5 rounded-md bg-slate-900 border border-slate-600 text-white sm:text-sm" /></div>
                <div className="mb-3"><label className="block text-xs text-slate-400 mb-1">Google Apps Script 網頁應用程式網址 (GET/POST 雙向同步)</label><input type="text" value={gasWebAppUrl} onChange={(e) => setGasWebAppUrl(e.target.value)} placeholder="https://script.google.com/macros/s/.../exec" className="w-full px-4 py-2.5 rounded-md bg-slate-900 border border-slate-600 text-white sm:text-sm" /></div>
              </div>
              {error && <div className="p-3 bg-red-900/30 border border-red-500/50 text-red-300 rounded-md text-sm">{String(error)}</div>}
              <button onClick={handleFetchButton} disabled={loading} className={`w-full flex justify-center py-3 px-4 border border-transparent rounded-md shadow-sm text-sm font-medium text-white bg-blue-600 hover:bg-blue-700 transition-colors ${loading ? 'opacity-50 cursor-not-allowed' : ''}`}>{loading ? '資料載入中...' : '儲存設定並匯入更新股價'}</button>
            </div>
            <div className="pt-4 border-t border-slate-700 mt-8">
              <div className="flex items-center justify-between mb-2">
                <h4 className="text-sm font-semibold text-slate-300 flex items-center">
                  <Activity className="w-4 h-4 mr-2 text-cyan-400" />
                  系統執行日誌 (Logs)
                  <span className="ml-2 text-[10px] font-mono px-1.5 py-0.5 rounded bg-slate-700 text-slate-300">{appLogs.length} 筆</span>
                </h4>
                <div className="flex items-center gap-2">
                  <button
                    onClick={() => {
                      const text = appLogs.map(l => `[${l.time}] [${l.level.toUpperCase()}] ${l.msg}`).join('\n');
                      navigator.clipboard?.writeText(text).then(() => setToast('✅ 已複製系統日誌至剪貼簿')).catch(() => setToast('複製失敗'));
                    }}
                    disabled={appLogs.length === 0}
                    className="text-[11px] px-2 py-1 rounded bg-slate-700 hover:bg-slate-600 text-slate-200 disabled:opacity-40 transition-colors"
                  >
                    複製日誌
                  </button>
                  <button
                    onClick={() => { setAppLogs([]); setToast('已清除畫面日誌'); }}
                    disabled={appLogs.length === 0}
                    className="text-[11px] px-2 py-1 rounded bg-rose-950/70 hover:bg-rose-900 border border-rose-500/40 text-rose-300 disabled:opacity-40 transition-colors"
                  >
                    清除
                  </button>
                </div>
              </div>
              <div ref={logsContainerRef} className="bg-slate-900 border border-slate-700 rounded-md p-3 h-56 overflow-y-auto text-[11px] font-mono whitespace-pre-wrap custom-scrollbar">
                {appLogs.length > 0 ? appLogs.map((log, i) => (
                  <div key={i} className={`mb-1 leading-relaxed ${log.level === 'error' ? 'text-red-400' : log.level === 'warn' ? 'text-amber-300' : log.level === 'ok' ? 'text-emerald-400' : 'text-slate-300'}`}>
                    <span className="text-slate-500 mr-2">[{log.time}]</span>
                    {log.msg}
                  </div>
                )) : <div className="text-slate-600 italic">暫無日誌紀錄...</div>}
              </div>
            </div>
          </div>
        )}
      </main>
    </div>
  );
};

export default App;