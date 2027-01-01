export type ConceptId =
  | "orbital_clusters"
  | "rrg"
  | "mst"
  | "beeswarm"
  | "return_pct"
  | "volatility_pct"
  | "liquidity_ratio"
  | "candlesticks"
  | "volume_profile"
  | "macro_clock"
  | "sharpe"
  | "max_drawdown"
  | "cagr"
  | "win_profit_factor"
  | "snapshot_hash"
  | "sma_crossover"
  | "tp_sl"
  | "regime_scrubber";

export type SchematicKind =
  | "candlestick"
  | "rrg"
  | "mst"
  | "beeswarm"
  | "volume_profile"
  | "drawdown"
  | "macro_clock"
  | "sharpe";

export interface InterpretContext {
  value?: number;
  secondaryValue?: number;
  benchmark?: number;
  ticker?: string;
  isAr: boolean;
}

export interface ConceptEntry {
  id: ConceptId;
  titleAr: string;
  titleEn: string;
  canonicalEn: string;
  summaryAr: string;
  summaryEn: string;
  whyItMattersAr: string;
  whyItMattersEn: string;
  caveatAr: string;
  caveatEn: string;
  schematic?: SchematicKind;
  formula?: {
    expr: string;
    vars: Array<{ sym: string; ar: string; en: string }>;
  };
  interpret?: (ctx: InterpretContext) => string | null;
  hasLearningLab?: boolean;
}

export const CONCEPT_REGISTRY: Record<ConceptId, ConceptEntry> = {
  orbital_clusters: {
    id: "orbital_clusters",
    titleAr: "عناقيد السيولة المدارية",
    titleEn: "Orbital Liquidity Clusters",
    canonicalEn: "Orbital Coverage & Liquidity Map",
    summaryAr: "خريطة مدارية تجمع أصول تداول حول مركز البيانات؛ كلما كبر القطر زاد عمق البيانات أو زخم السيولة.",
    summaryEn: "An orbital map grouping TASI assets around the data hub; larger halos reflect deeper bar coverage or liquidity weight.",
    whyItMattersAr: "تمنحك نظرة فورية على تغطية البيانات وتمركز السيولة بين الأسهم القيادية دون الحاجة لمسح جداول طويلة.",
    whyItMattersEn: "Gives an instant snapshot of data completeness and liquidity concentration across TASI leaders without scanning tables.",
    caveatAr: "حجم الدائرة يعبّر عن الوزن النسبي للسيولة/البيانات وليس توصية شراء أو بيع.",
    caveatEn: "Node size represents relative liquidity/coverage weight, not a buy or sell recommendation.",
    schematic: "beeswarm",
    hasLearningLab: true,
  },

  rrg: {
    id: "rrg",
    titleAr: "خريطة الدوران النسبي",
    titleEn: "Relative Rotation Phase Map",
    canonicalEn: "RRG · RS-Ratio vs RS-Momentum",
    summaryAr: "تُظهر موقع كل سهم مقارنةً بمؤشر تاسي عبر 4 أرباع (يتحسّن ← قيادي ← يضعف ← متأخر) مع ذيل يوضح اتجاه الحركة.",
    summaryEn: "Plots each asset's relative strength and momentum against ^TASI.SR across 4 quadrants with historical comet trails.",
    whyItMattersAr: "تساعدك على اكتشاف الأسهم التي بدأت تكتسب زخمًا مبكرًا في ربع «يتحسّن» قبل أن تصبح قيادية.",
    whyItMattersEn: "Helps spot assets building early relative strength in the Improving quadrant before they become crowded leaders.",
    caveatAr: "الأسهم تميل للدوران مع عقارب الساعة لكنها قد تعكس مسارها عند الصدمات أو إعلانات الأرباح.",
    caveatEn: "Trails often rotate clockwise, but earnings or macro shocks can abruptly reverse quadrant trajectories.",
    schematic: "rrg",
    formula: {
      expr: "RS = (Price_i / Price_TASI) × 100  |  RS-Ratio = 100 + Z_10w(RS)",
      vars: [
        { sym: "RS", ar: "القوة النسبية للسهم مقابل تاسي (تجميع أسبوعي الخميس)", en: "Asset-to-TASI relative strength (W-THU cadence)" },
        { sym: "100", ar: "خط التعادل مع مؤشر السوق المرجعي", en: "Neutral benchmark parity line" },
      ],
    },
    hasLearningLab: true,
  },

  mst: {
    id: "mst",
    titleAr: "شبكة الارتباط والعدوى",
    titleEn: "Correlation & Contagion Backbone",
    canonicalEn: "Mantegna Minimum Spanning Tree (MST)",
    summaryAr: "تُبسط مصفوفة الارتباطات المعقدة إلى أهم (N-1) رابطًا مباشرًا فقط، لتكشف أي الأسهم تتحرك معًا ككتلة واحدة.",
    summaryEn: "Compresses a dense correlation matrix into only the strongest (N-1) backbone links showing which stocks co-move.",
    whyItMattersAr: "أساسية لفحص مخاطر التركز: امتلاك سهمين مرتبطين بـ ρ = 0.85 يعني أنك تحمل مخاطرة متقاربة جدًا وليست تنويعًا حقيقيًا.",
    whyItMattersEn: "Essential for concentration risk: holding two stocks at ρ = 0.85 provides far less diversification than it appears.",
    caveatAr: "الارتباط الإحصائي لا يعني السببية، وقد ترتفع الارتباطات فجأة أثناء هبوط السوق الجماعي.",
    caveatEn: "Correlation is not causation, and pairwise correlations often spike sharply during market-wide selloffs.",
    schematic: "mst",
    formula: {
      expr: "d(i, j) = √( 2 × (1 − ρ_ij) )",
      vars: [
        { sym: "ρ_ij", ar: "معامل ارتباط بيرسون لعوائد السهمين (-1 إلى +1)", en: "Pearson return correlation (-1 to +1)" },
        { sym: "d(i,j)", ar: "المسافة المترية (كلما صغرت كان الترابط أقوى)", en: "Ultrametric distance (smaller = tighter link)" },
      ],
    },
    hasLearningLab: true,
  },

  beeswarm: {
    id: "beeswarm",
    titleAr: "مخطط انتشار السيولة واتساع السوق",
    titleEn: "Cross-Sectional Beeswarm Strip",
    canonicalEn: "Beeswarm Breadth · sqrt-Area",
    summaryAr: "يرصّ جميع الأسهم على خط قياس دقيق واحد دون تداخل، مع خط «الوسيط» لتعرف فورًا من يتفوق ومن يتأخر.",
    summaryEn: "Places every asset at its exact quantitative X-position without overlap, anchored by the basket Median.",
    whyItMattersAr: "بعكس الجداول، ترى في ثانية واحدة هل صعود السوق واسع يشمل أغلب الأسهم أم محصور في سهم واحد فقط.",
    whyItMattersEn: "Shows in one glance whether market gains are broad-based or carried by a single outlier.",
    caveatAr: "حجم الفقاعة يتناسب مع الجذر التربيعي للسيولة (sqrt) حتى تكون المساحة عادلة بصريًا.",
    caveatEn: "Bubble radius uses sqrt scaling so visual area stays proportional to liquidity.",
    schematic: "beeswarm",
    hasLearningLab: true,
  },

  return_pct: {
    id: "return_pct",
    titleAr: "العائد التراكمي للنافذة",
    titleEn: "Window Return %",
    canonicalEn: "Cumulative Return (60d)",
    summaryAr: "النسبة المئوية لتغير سعر السهم خلال فترة القياس (60 يوم تداول) مقارنة بسعر بدايتها.",
    summaryEn: "Percentage price change of the asset over the active lookback window (60 trading sessions).",
    whyItMattersAr: "مقارنة عائد السهم بوسيط السلة أو بمؤشر تاسي تكشف إن كان الأداء نابعًا من السهم نفسه أم من السوق كله.",
    whyItMattersEn: "Comparing an asset's return against the basket median isolates stock-specific alpha from broad market drift.",
    caveatAr: "العائد وحده بدون قراءة التقلب أو التراجع الأقصى قد يخفي مخاطرة عالية.",
    caveatEn: "Return alone without volatility or drawdown context can mask excessive downside risk.",
    schematic: "beeswarm",
    formula: {
      expr: "R_60d = (Close_t / Close_{t-60} − 1) × 100%",
      vars: [
        { sym: "Close_t", ar: "سعر الإغلاق الأحدث", en: "Latest closing price" },
        { sym: "Close_{t-60}", ar: "سعر الإغلاق قبل 60 جلسة تداول", en: "Closing price 60 sessions ago" },
      ],
    },
    interpret: ({ value, benchmark, ticker, isAr }) => {
      if (value === undefined) return null;
      const diff = benchmark !== undefined ? Number((value - benchmark).toFixed(2)) : null;
      const label = ticker ?? (isAr ? "السهم" : "Asset");
      if (isAr) {
        if (diff !== null) {
          const dir = diff >= 0 ? `متفوقًا بـ +${diff}%` : `أقل بـ ${diff}%`;
          return `عائد ${label} الحالي هو ${value >= 0 ? "+" : ""}${value}% (${dir} عن وسيط السلة ${benchmark}%).`;
        }
        return `عائد ${label} في هذه النافذة هو ${value >= 0 ? "+" : ""}${value}%.`;
      }
      if (diff !== null) {
        const dir = diff >= 0 ? `ahead by +${diff}%` : `trailing by ${diff}%`;
        return `${label} returned ${value >= 0 ? "+" : ""}${value}% (${dir} vs basket median ${benchmark}%).`;
      }
      return `${label} window return is ${value >= 0 ? "+" : ""}${value}%.`;
    },
  },

  volatility_pct: {
    id: "volatility_pct",
    titleAr: "معدل التقلب السنوي",
    titleEn: "Annualized Volatility",
    canonicalEn: "Volatility (σ · 252d)",
    summaryAr: "يقيس مدى اتساع تذبذب سعر السهم صعودًا وهبوطًا؛ كلما ارتفعت النسبة زادت حدة التقلبات اليومية.",
    summaryEn: "Measures how widely an asset's price swings; higher percentages signal sharper day-to-day price moves.",
    whyItMattersAr: "يحدد حجم المخاطرة السعرية اليومية ويساعدك على ضبط مستوى وقف الخسارة (Stop Loss) بشكل منطقي.",
    whyItMattersEn: "Quantifies expected price turbulence and helps calibrate sensible stop-loss and position sizes.",
    caveatAr: "التقلب يقيس التذبذب في الاتجاهين (صعودًا وهبوطًا)، ولا يمنع حدوث قفزات مفاجئة تتجاوز المتوسط.",
    caveatEn: "Volatility captures both upside and downside swings, and market crashes can exceed normal 1σ bounds.",
    schematic: "sharpe",
    formula: {
      expr: "σ_annual = std(r_daily) × √252",
      vars: [
        { sym: "r_daily", ar: "العوائد اليومية للسهم", en: "Daily percentage returns" },
        { sym: "√252", ar: "عامل التحويل لعدد أيام التداول السنوية", en: "Annualization factor (~252 trading days)" },
      ],
    },
    interpret: ({ value, ticker, isAr }) => {
      if (value === undefined) return null;
      const daily = (value / Math.sqrt(252)).toFixed(2);
      const bucketAr = value < 15 ? "تقلب هادئ (دفاعي)" : value <= 28 ? "تقلب متوسط معتاد" : "تقلب مرتفع";
      const bucketEn = value < 15 ? "low / defensive" : value <= 28 ? "moderate / typical" : "elevated";
      const label = ticker ?? (isAr ? "السهم" : "Asset");
      return isAr
        ? `تقلب ${label} السنوي ${value}% (${bucketAr}): يعني حركة يومية معتادة بحدود ±${daily}%.`
        : `${label} annualized volatility is ${value}% (${bucketEn}): typical daily swing ≈ ±${daily}%.`;
    },
  },

  liquidity_ratio: {
    id: "liquidity_ratio",
    titleAr: "نسبة السيولة النسبية",
    titleEn: "Relative Liquidity Ratio",
    canonicalEn: "20d / 120d Volume Ratio",
    summaryAr: "تقارن متوسط حجم التداول في آخر 20 جلسة بمتوسط آخر 120 جلسة لمعرفة هل السيولة تتدفق للسهم الآن أم تخفت.",
    summaryEn: "Compares recent 20-day average volume against the 120-day baseline to detect fresh liquidity inflows.",
    whyItMattersAr: "القراءة الأعلى من 1.2x تعني اهتمامًا متزايدًا من السيولة النشطة، بينما أقل من 0.8x تعني هدوءًا أو فتورًا.",
    whyItMattersEn: "Readings above 1.2x signal active institutional/retail participation; below 0.8x signals quiet trading.",
    caveatAr: "ارتفاع السيولة قد يصاحب اختراقًا صعوديًا أو بيعًا مكثفًا — اربطها دائمًا باتجاه السعر.",
    caveatEn: "High relative volume can accompany either breakouts or heavy distribution—always pair with price direction.",
    schematic: "volume_profile",
    formula: {
      expr: "Liquidity Ratio = SMA(Volume, 20) / SMA(Volume, 120)",
      vars: [
        { sym: "20d", ar: "متوسط أحجام التداول الشهرية الأخيرة", en: "Recent 1-month average volume" },
        { sym: "120d", ar: "متوسط أحجام التداول لنصف سنة", en: "6-month baseline volume" },
      ],
    },
    interpret: ({ value, ticker, isAr }) => {
      if (value === undefined) return null;
      const label = ticker ?? (isAr ? "السهم" : "Asset");
      if (isAr) {
        const desc = value >= 1.25 ? "تدفق سيولة أعلى من المعتاد" : value >= 0.85 ? "سيولة قريبة من المتوسط" : "تداول هادئ دون المتوسط";
        return `سيولة ${label} الآن عند ${value}x من متوسط 6 أشهر (${desc}).`;
      }
      const desc = value >= 1.25 ? "elevated volume inflow" : value >= 0.85 ? "near baseline volume" : "quieter than baseline";
      return `${label} liquidity is ${value}x its 6-month average (${desc}).`;
    },
  },

  candlesticks: {
    id: "candlesticks",
    titleAr: "الشموع اليابانية اليومية",
    titleEn: "Daily OHLCV Candlesticks",
    canonicalEn: "Open · High · Low · Close",
    summaryAr: "كل شمعة تلخّص جلسة تداول كاملة: جسم الشمعة بين الافتتاح والإغلاق، والذيلان يظهران أعلى وأدنى سعر وصلت إليه الجلسة.",
    summaryEn: "Each candle summarizes one trading session: the body spans Open-to-Close, while wicks show session High and Low.",
    whyItMattersAr: "الشمعة الخضراء تعني أن الإغلاق أعلى من الافتتاح (تفوق المشترين)، والذيل الطويل يكشف رفض السوق لأسعار متطرفة.",
    whyItMattersEn: "Green candles close above open (buyers won the session); long wicks reveal price rejection at extremes.",
    caveatAr: "الشمعة الواحدة لا تكفي وحدها؛ اقرأها دائمًا مع الحجم (Volume Profile) ومستويات الدعم والمقاومة.",
    caveatEn: "A single candle rarely tells the full story—always read it alongside volume and broader trend context.",
    schematic: "candlestick",
    hasLearningLab: true,
  },

  volume_profile: {
    id: "volume_profile",
    titleAr: "ملف السيولة عند السعر",
    titleEn: "Tadawul Volume Profile",
    canonicalEn: "Volume-at-Price · POC & Value Area",
    summaryAr: "يُظهر عند أي مستويات سعرية تركزت معظم صفقات السوق؛ أطول عمود هو «نقطة التحكم POC» (السعر الأكثر عدالة وقبولًا).",
    summaryEn: "Shows how much volume traded at each exact Tadawul price tier; the longest bar is the Point of Control (POC).",
    whyItMattersAr: "مناطق الحجم العالي تعمل كمغناطيس أو دعم/مقاومة قوية لأن أغلب المتداولين بنوا مراكزهم عندها.",
    whyItMattersEn: "High-volume price shelves often act as strong support/resistance because major positions were built there.",
    caveatAr: "مضبوط في قنطار على وحدات تذبذب تداول المتدرجة (0.01 إلى 0.50 ريال حسب الشريحة السعرية).",
    caveatEn: "Calibrated in Quintal to Tadawul's tiered tick-size schedule (0.01 to 0.50 SAR).",
    schematic: "volume_profile",
    hasLearningLab: true,
  },

  macro_clock: {
    id: "macro_clock",
    titleAr: "ساعة الدورة الاقتصادية السعودية",
    titleEn: "Saudi Macro Cycle Clock",
    canonicalEn: "SAMA Repo vs Brent Crude Regime",
    summaryAr: "تربط بين سعر الفائدة السعودي (ريبو ساما) وسعر خام برنت لتحديد البيئة الكلية الحالية (توسع، تشديد، تباطؤ، أو تعافي).",
    summaryEn: "Maps SAMA Repo interest rates against Brent crude to identify the prevailing Saudi macroeconomic regime.",
    whyItMattersAr: "أداء البنوك يتأثر مباشرة بأسعار الفائدة، بينما الطاقة والبتروكيماويات والإنفاق الكلي تتأثر بدورة النفط.",
    whyItMattersEn: "Saudi banks respond directly to SAMA Repo shifts, while Energy and Materials track Brent oil cycles.",
    caveatAr: "التحولات الكلية تظهر آثارها تدريجيًا على أرباح الشركات خلال أرباع مالية وليس في جلسة واحدة.",
    caveatEn: "Macro regime shifts transmit into corporate earnings over quarters rather than single sessions.",
    schematic: "macro_clock",
  },

  sharpe: {
    id: "sharpe",
    titleAr: "نسبة شارب وسورتينو",
    titleEn: "Sharpe & Sortino Ratios",
    canonicalEn: "Risk-Adjusted Return Quality",
    summaryAr: "تقيس كم وحدة عائد تحققت مقابل كل وحدة مخاطرة؛ كلما ارتفعت عن 1.0 كان العائد «أنظف» وأقل توترًا.",
    summaryEn: "Measures excess return earned per unit of risk; values above 1.0 indicate cleaner, steadier performance.",
    whyItMattersAr: "تفرّق بين استراتيجية ربحت 20% بهدوء واستراتيجية ربحت 20% بتذبذب مرعب قد يدفعك للخروج بخسارة.",
    whyItMattersEn: "Distinguishes a smooth +20% equity curve from a wild +20% rollercoaster that is hard to hold.",
    caveatAr: "شارب يعاقب التذبذب الصاعد والهابط معًا، بينما سورتينو يركز على التذبذب الهابط (الخسائر) فقط.",
    caveatEn: "Sharpe penalizes both upside and downside volatility; Sortino focuses strictly on downside volatility.",
    schematic: "sharpe",
    formula: {
      expr: "Sharpe = (R_p − R_f) / σ_p",
      vars: [
        { sym: "R_p", ar: "العائد السنوي للاستراتيجية", en: "Annualized strategy return" },
        { sym: "R_f", ar: "العائد الخالي من المخاطرة", en: "Risk-free benchmark rate" },
        { sym: "σ_p", ar: "التقلب السنوي للعوائد", en: "Annualized return volatility" },
      ],
    },
    interpret: ({ value, isAr }) => {
      if (value === undefined) return null;
      if (isAr) {
        const tier = value >= 1.5 ? "قوي جدًا مقارنة بمخاطرته" : value >= 1.0 ? "جيد ومتوازن" : value >= 0.5 ? "مقبول لكنه يحتاج تحسينًا" : "ضعيف مقابل التذبذب";
        return `نسبة شارب الحالية ${value.toFixed(2)} (${tier}).`;
      }
      const tier = value >= 1.5 ? "strong risk-adjusted quality" : value >= 1.0 ? "solid and balanced" : value >= 0.5 ? "modest" : "weak vs volatility";
      return `Current Sharpe is ${value.toFixed(2)} (${tier}).`;
    },
    hasLearningLab: true,
  },

  max_drawdown: {
    id: "max_drawdown",
    titleAr: "التراجع الأقصى من القمة للقاع",
    titleEn: "Maximum Drawdown",
    canonicalEn: "Peak-to-Trough Worst Drop",
    summaryAr: "أسوأ هبوط مرّت به المحفظة من أعلى قمة وصلت لها حتى أدنى قاع قبل أن تبدأ بالتعافي.",
    summaryEn: "The largest historical drop from an equity peak to a subsequent trough before recovering.",
    whyItMattersAr: "هو اختبار الأعصاب الحقيقي: يخبرك بأقصى خسارة مؤقتة كان عليك تحملها لو طبّقت هذه الاستراتيجية.",
    whyItMattersEn: "The real pain test: reveals the worst temporary loss you would have had to endure.",
    caveatAr: "رياضيات التعافي غير متماثلة: خسارة -20% تحتاج +25% للتعافي، وخسارة -50% تحتاج +100%!",
    caveatEn: "Recovery math is asymmetric: a -20% drop requires +25% to break even, and -50% requires +100%.",
    schematic: "drawdown",
    formula: {
      expr: "MDD = min( (Equity_t − Peak_t) / Peak_t )  |  Recovery = d / (1 − d)",
      vars: [
        { sym: "Peak_t", ar: "أعلى قيمة وصلت لها المحفظة حتى اللحظة t", en: "Running highest equity peak up to time t" },
        { sym: "d", ar: "نسبة التراجع الموجبة", en: "Absolute drawdown fraction" },
      ],
    },
    interpret: ({ value, isAr }) => {
      if (value === undefined) return null;
      const absD = Math.abs(value);
      const recov = absD < 99 ? ((absD / (100 - absD)) * 100).toFixed(1) : "∞";
      if (isAr) {
        const tier = absD <= 10 ? "هبوط محدود ومريح" : absD <= 20 ? "تصحيح متوسط" : "هبوط حاد يتطلب إدارة مخاطر صارمة";
        return `أسوأ تراجع كان -${absD.toFixed(2)}% (${tier}) — واحتاج ربح +${recov}% للعودة لنقطة التعادل.`;
      }
      const tier = absD <= 10 ? "shallow / contained" : absD <= 20 ? "moderate correction" : "steep drawdown";
      return `Worst peak-to-trough drop was -${absD.toFixed(2)}% (${tier}), requiring +${recov}% to break even.`;
    },
    hasLearningLab: true,
  },

  cagr: {
    id: "cagr",
    titleAr: "معدل النمو السنوي المركب",
    titleEn: "Compound Annual Growth Rate",
    canonicalEn: "CAGR",
    summaryAr: "يمثل متوسط النمو السنوي الثابت الذي كان سيحوّل رأس مالك الابتدائي إلى القيمة النهائية خلال نفس المدة.",
    summaryEn: "The smoothed annual rate of return required for capital to grow from its starting value to its ending value.",
    whyItMattersAr: "يتيح مقارنة عادلة بين استراتيجيات اختُبرت على مدد زمنية مختلفة (سنة مقابل 5 سنوات).",
    whyItMattersEn: "Allows fair apples-to-apples comparison across strategies tested over different time horizons.",
    caveatAr: "CAGR رقم مُنعّم يخفي التقلبات القاسية داخل السنوات — اقرأه دائمًا بجانب التراجع الأقصى.",
    caveatEn: "CAGR smooths over intra-year volatility—always inspect it alongside Maximum Drawdown.",
    formula: {
      expr: "CAGR = (V_final / V_initial)^(1 / years) − 1",
      vars: [
        { sym: "V_final", ar: "قيمة المحفظة النهائية", en: "Ending portfolio value" },
        { sym: "years", ar: "عدد سنوات الاختبار", en: "Backtest duration in years" },
      ],
    },
    interpret: ({ value, isAr }) => {
      if (value === undefined) return null;
      return isAr
        ? `معدل النمو السنوي المركب ${value.toFixed(2)}% سنويًا (لو استمر بنفس الوتيرة يتضاعف رأس المال خلال ~${value > 0 ? (72 / value).toFixed(1) : "—"} سنة وفق قاعدة 72).`
        : `Compounded annual growth is ${value.toFixed(2)}%/yr (Rule of 72 doubling time ≈ ${value > 0 ? (72 / value).toFixed(1) : "—"} yrs).`;
    },
  },

  win_profit_factor: {
    id: "win_profit_factor",
    titleAr: "نسبة الفوز ومعامل الربح",
    titleEn: "Win Rate & Profit Factor",
    canonicalEn: "Win % · Gross Profit / Gross Loss",
    summaryAr: "نسبة الفوز هي حصة الصفقات الرابحة، ومعامل الربح هو إجمالي الأرباح مقسومًا على إجمالي الخسائر (أعلى من 1.5 جيد).",
    summaryEn: "Win Rate is the share of profitable trades; Profit Factor is gross gains divided by gross losses (>1.5 is healthy).",
    whyItMattersAr: "استراتيجية بنسبة فوز 45% فقط قد تكون مربحة جدًا إذا كان متوسط ربح الصفقة ضعف متوسط خسارتها (معامل ربح > 1.5).",
    whyItMattersEn: "A 45% win-rate strategy can still thrive if average wins are much larger than average losses (PF > 1.5).",
    caveatAr: "عدد صفقات قليل جدًا (أقل من 15 صفقة) قد يعطي نسبة فوز مرتفعة بالمصادفة.",
    caveatEn: "Small sample sizes (<15 trades) can produce deceptively high win rates by chance.",
    formula: {
      expr: "Profit Factor = Σ(Winning Trades) / |Σ(Losing Trades)|",
      vars: [
        { sym: "PF > 1.0", ar: "الاستراتيجية صافي رابحة قبل المصاريف الإضافية", en: "Net profitable strategy" },
        { sym: "PF > 1.8", ar: "هامش أمان قوي ضد الانزلاق السعري", en: "Strong buffer against slippage" },
      ],
    },
  },

  snapshot_hash: {
    id: "snapshot_hash",
    titleAr: "بصمة التحقق الحتمية",
    titleEn: "Deterministic SHA-256 Snapshot",
    canonicalEn: "Reproducible Research Hash",
    summaryAr: "توقيع رقمي فريد للبيانات والمعاملات المستخدمة؛ يضمن أن إعادة تشغيل نفس التجربة ستنتج نفس الأرقام تمامًا.",
    summaryEn: "A cryptographic fingerprint of the exact dataset and parameters used, guaranteeing 100% reproducible results.",
    whyItMattersAr: "في البحث المالي الجاد، توثيق اللقطة يمنع تضارب التقارير عند تحديث بيانات السوق لاحقًا.",
    whyItMattersEn: "In serious financial research, snapshot hashing prevents report drift when new market bars arrive later.",
    caveatAr: "تغيّر أي شمعة أو معامل واحد ينتج بصمة SHA-256 مختلفة تلقائيًا.",
    caveatEn: "Changing even a single bar or parameter produces a completely distinct SHA-256 hash.",
  },

  sma_crossover: {
    id: "sma_crossover",
    titleAr: "تقاطع المتوسطات المتحركة",
    titleEn: "SMA Fast / Slow Crossover",
    canonicalEn: "Simple Moving Average Trend Filter",
    summaryAr: "يقارن متوسط السعر القصير (السريع) بالمتوسط الطويل (البطيء) لاكتشاف بداية اتجاه صاعد أو نهايته.",
    summaryEn: "Compares a short-window average price against a longer baseline to detect emerging uptrends or trend exhaustion.",
    whyItMattersAr: "عندما يخترق المتوسط السريع (مثل 20 يومًا) المتوسط البطيء (50 يومًا) صعودًا، فهذه إشارة زخم كلاسيكية.",
    whyItMattersEn: "When Fast SMA (e.g., 20d) crosses above Slow SMA (50d), it signals positive trend momentum.",
    caveatAr: "المتوسطات مؤشر «متأخر» بطبيعته؛ تتألق في الأسواق ذات الاتجاه الواضح وتكثر إشاراتها الخاطئة في التذبذب العرضي.",
    caveatEn: "Moving averages lag price turns; they excel in strong trends but can whipsaw in sideways markets.",
    hasLearningLab: true,
  },

  tp_sl: {
    id: "tp_sl",
    titleAr: "جني الأرباح ووقف الخسارة",
    titleEn: "Take Profit (TP) & Stop Loss (SL)",
    canonicalEn: "Automated Trade Risk Guardrails",
    summaryAr: "قواعد آلية تُغلق الصفقة عند تحقيق هدف الربح (TP%) أو تحدّ الخسارة عند سقف محدد (SL%) لحماية رأس المال.",
    summaryEn: "Automated exit rules locking in gains at target TP% or capping downside loss at SL%.",
    whyItMattersAr: "تمنع صفقة خاسرة واحدة من ابتلاع أرباح عدة أشهر، وتُثبت نسبة العائد إلى المخاطرة (مثل 12% ربح مقابل 5% خسارة).",
    whyItMattersEn: "Prevents one bad trade from erasing months of gains and enforces a disciplined reward-to-risk ratio.",
    caveatAr: "وقف الخسارة الضيق جدًا (أقل من التقلب اليومي الطبيعي للسهم) قد يخرجك من صفقات رابحة مبكرًا.",
    caveatEn: "Setting SL tighter than the stock's normal daily noise can trigger premature shakeouts.",
    schematic: "drawdown",
    hasLearningLab: true,
  },

  regime_scrubber: {
    id: "regime_scrubber",
    titleAr: "شريط الإعادة الزمنية للأنظمة",
    titleEn: "Synchronized Regime Time-Scrubber",
    canonicalEn: "Historical Bar Replay",
    summaryAr: "يتيح لك تحريك الزمن للخلف والأمام لرؤية كيف تغيّرت قيادة السوق والارتباطات والسيولة عبر الأزمات والدورات.",
    summaryEn: "Lets you scrub or replay history to watch market leadership, correlations, and liquidity shift across regimes.",
    whyItMattersAr: "يكشف هل تفوق السهم ثابت عبر الدورات أم أنه ظاهرة مؤقتة مرتبطة بفترة محددة فقط.",
    whyItMattersEn: "Reveals whether an asset's leadership persists across cycles or was a one-off regime fluke.",
    caveatAr: "البيانات الحية تأتي من PostgreSQL 16 بمجرد مزامنة الشموع، وتظهر معها شارة LIVE POSTGRES.",
    caveatEn: "Powered live by PostgreSQL 16 candles once synced, indicated by the emerald LIVE POSTGRES badge.",
  },
};
