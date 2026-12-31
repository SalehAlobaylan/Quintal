from __future__ import annotations

from typing import Any

LEARNING_MODULES: list[dict[str, Any]] = [
    {
        "slug": "dual-sma-crossover",
        "title_en": "Dual Moving Average Crossover",
        "title_ar": "تقاطع المتوسطات المتحركة البسيطة",
        "difficulty": "beginner",
        "category": "trend",
        "mode": "dsl",
        "default_ticker": "2222.SR",
        "formula_latex": r"\text{Entry: } \text{SMA}_t(n_{\text{fast}}) > \text{SMA}_t(n_{\text{slow}}), \quad \text{Exit: } \text{SMA}_t(n_{\text{fast}}) < \text{SMA}_t(n_{\text{slow}})",
        "summary_en": "Captures sustained directional trends by entering when short-term price momentum rises above the long-term baseline.",
        "summary_ar": "يلتقط الاتجاهات السعرية الممتدة عبر الدخول عندما يتجاوز متوسط السعر قصير الأجل المتوسط طويل الأجل.",
        "intuition_en": "A fast moving average reacts quickly to new information while a slow moving average filters out daily noise. When the fast line crosses above the slow line (Golden Cross), trend-followers bet that positive drift will persist.",
        "intuition_ar": "يتفاعل المتوسط السريع بسرعة مع حركة السعر الجديدة بينما يُصفّي المتوسط البطيء الضوضاء اليومية. عند تقاطع السريع فوق البطيء (التقاطع الذهبي)، يراهن الباحث على استمرار الزخم الصاعد.",
        "pitfalls_en": "Suffers frequent whipsaw losses during sideways, range-bound markets and always enters late after a trend has already begun.",
        "pitfalls_ar": "يعاني من إشارات كاذبة متكررة (Whipsaw) في الأسواق العرضية المتذبذبة، ويدخل عادةً متأخراً بعد بداية الحركة.",
        "entry_template": "SMA({fast}) > SMA({slow})",
        "exit_template": "SMA({fast}) < SMA({slow})",
        "params": [
            {"name": "fast", "label_en": "Fast SMA Period", "label_ar": "فترة المتوسط السريع", "min": 5, "max": 50, "step": 1, "default": 15},
            {"name": "slow", "label_en": "Slow SMA Period", "label_ar": "فترة المتوسط البطيء", "min": 20, "max": 200, "step": 5, "default": 50},
        ],
    },
    {
        "slug": "rsi-trend-reversion",
        "title_en": "RSI Mean Reversion with Trend Filter",
        "title_ar": "الارتداد للمتوسط عبر RSI مع فلتر اتجاه",
        "difficulty": "beginner",
        "category": "mean_reversion",
        "mode": "dsl",
        "default_ticker": "1180.SR",
        "formula_latex": r"\text{RSI}_t(n) = 100 - \frac{100}{1 + \text{RS}_t}, \quad \text{Entry: } \text{RSI}_t(n) < \theta_{\text{low}} \land C_t > \text{SMA}_t(m)",
        "summary_en": "Buys short-term oversold pullbacks strictly inside a broader uptrend to avoid catching falling knives.",
        "summary_ar": "يشتري التراجعات قصيرة الأجل (تشبع بيعي) بشرط بقاء السهم في اتجاه صاعد عام لتجنب التقاط السكين الساقطة.",
        "intuition_en": "Pure mean reversion fails when a company enters structural decline. Adding a long-term SMA trend filter restricts entries to healthy pullbacks within bullish regimes.",
        "intuition_ar": "الارتداد البحت يفشل عندما يكون السهم في مسار هابط هيكلي. إضافة فلتر المتوسط طويل الأجل تقصر الصفقات على التصحيحات الصحية داخل الاتجاه الصاعد.",
        "pitfalls_en": "In sharp macro selloffs, price can stay oversold far longer than expected before crossing below the trend filter.",
        "pitfalls_ar": "في الانهيارات الكلية الحادة قد يبقى المؤشر في منطقة التشبع البيعي لفترة طويلة قبل أن يكسر فلتر الاتجاه.",
        "entry_template": "RSI({rsi_period}) < {oversold} AND CLOSE > SMA({trend_sma})",
        "exit_template": "RSI({rsi_period}) > {overbought}",
        "params": [
            {"name": "rsi_period", "label_en": "RSI Window", "label_ar": "فترة RSI", "min": 5, "max": 28, "step": 1, "default": 10},
            {"name": "oversold", "label_en": "Oversold Threshold", "label_ar": "حد التشبع البيعي", "min": 15, "max": 45, "step": 1, "default": 32},
            {"name": "overbought", "label_en": "Exit RSI Threshold", "label_ar": "حد الخروج RSI", "min": 55, "max": 85, "step": 1, "default": 68},
            {"name": "trend_sma", "label_en": "Trend Filter SMA", "label_ar": "متوسط فلتر الاتجاه", "min": 50, "max": 200, "step": 10, "default": 100},
        ],
    },
    {
        "slug": "bollinger-volatility-reversion",
        "title_en": "Bollinger Band Volatility Reversion",
        "title_ar": "ارتداد نطاقات بولينجر التكيفية",
        "difficulty": "beginner",
        "category": "mean_reversion",
        "mode": "dsl",
        "default_ticker": "2010.SR",
        "formula_latex": r"\text{BB}_{\text{lower}} = \mu_n - k\sigma_n, \quad \text{Entry: } C_t < \text{BB}_{\text{lower}}, \quad \text{Exit: } C_t > \mu_n",
        "summary_en": "Uses rolling standard deviation envelopes to enter statistically extreme dips and exit upon returning to the rolling mean.",
        "summary_ar": "يستخدم الانحراف المعياري المتحرك للدخول عند الانحرافات السعرية المتطرفة والخروج عند العودة للمتوسط.",
        "intuition_en": "Unlike fixed percentage bands, Bollinger Bands automatically widen in high-volatility regimes and tighten in calm markets, normalizing price excursions by realized volatility.",
        "intuition_ar": "بعكس النطاقات الثابتة، تتسع نطاقات بولينجر تلقائياً في الفترات المتقلبة وتضيق في الفترات الهادئة، مما يُعيّر حركة السعر وفق التقلب الفعلي.",
        "pitfalls_en": "Band walks during strong breakout trends can produce deep drawdowns without a stop-loss.",
        "pitfalls_ar": "المشي على النطاق السفلي أثناء الهبوط القوي قد يسبب تراجعات حادة إذا لم يُستخدم وقف خسارة.",
        "entry_template": "CLOSE < BB_LOWER({period}, {std_dev})",
        "exit_template": "CLOSE > BB_MIDDLE({period}, {std_dev})",
        "params": [
            {"name": "period", "label_en": "Rolling Window", "label_ar": "النافذة المتحركة", "min": 10, "max": 50, "step": 2, "default": 20},
            {"name": "std_dev", "label_en": "Std Dev Multiplier (k)", "label_ar": "مضاعف الانحراف المعياري", "min": 1.5, "max": 3.0, "step": 0.1, "default": 2.0},
        ],
    },
    {
        "slug": "macd-momentum-impulse",
        "title_en": "MACD Momentum Impulse",
        "title_ar": "زخم تقاطع MACD",
        "difficulty": "intermediate",
        "category": "momentum",
        "mode": "dsl",
        "default_ticker": "7010.SR",
        "formula_latex": r"\text{MACD}_t = \text{EMA}_t(f) - \text{EMA}_t(s), \quad \text{Signal}_t = \text{EMA}_t(\text{MACD}, g)",
        "summary_en": "Tracks acceleration in exponential trend spreads by entering when MACD crosses above its smoothed signal line.",
        "summary_ar": "يرصد تسارع الفارق بين المتوسطات الأسية عبر الدخول عند تجاوز خط MACD لخط الإشارة الممهّد.",
        "intuition_en": "Because MACD measures the difference between two EMAs and compares it against its own EMA, it acts as a second-order momentum oscillator that catches shifts earlier than a simple SMA cross.",
        "intuition_ar": "لأن MACD يقيس الفارق بين متوسطين أسيّين ثم يقارنه بمتوسطه الأسي، يعمل كمذبذب زخم من الدرجة الثانية يلتقط التحولات أسرع من التقاطع البسيط.",
        "pitfalls_en": "Sensitive to short-term noise if fast/signal windows are tuned too aggressively.",
        "pitfalls_ar": "حساس للضوضاء قصيرة الأجل عند تقليص الفترات بشكل مفرط.",
        "entry_template": "MACD({fast}, {slow}, {signal}) > MACD_SIGNAL({fast}, {slow}, {signal})",
        "exit_template": "MACD({fast}, {slow}, {signal}) < MACD_SIGNAL({fast}, {slow}, {signal})",
        "params": [
            {"name": "fast", "label_en": "Fast EMA", "label_ar": "EMA السريع", "min": 6, "max": 20, "step": 1, "default": 12},
            {"name": "slow", "label_en": "Slow EMA", "label_ar": "EMA البطيء", "min": 18, "max": 40, "step": 1, "default": 26},
            {"name": "signal", "label_en": "Signal EMA", "label_ar": "EMA الإشارة", "min": 5, "max": 15, "step": 1, "default": 9},
        ],
    },
    {
        "slug": "adx-filtered-ema-breakout",
        "title_en": "ADX-Filtered EMA Trend Breakout",
        "title_ar": "اختراق EMA بفلتر قوة الاتجاه ADX",
        "difficulty": "intermediate",
        "category": "trend",
        "mode": "dsl",
        "default_ticker": "^TASI.SR",
        "formula_latex": r"\text{Entry: } \text{EMA}_t(f) > \text{EMA}_t(s) \land \text{ADX}_t(p) > \tau",
        "summary_en": "Combines EMA direction with the Average Directional Index (ADX) to trade only when trend strength is statistically present.",
        "summary_ar": "يدمج اتجاه المتوسط الأسي مع مؤشر قوة الاتجاه ADX لتجنب التداول في الأسواق العرضية الضعيفة.",
        "intuition_en": "ADX is non-directional: it measures how strong a trend is rather than whether it is up or down. Requiring ADX > 20–25 filters out many false crossovers in choppy regimes.",
        "intuition_ar": "مؤشر ADX لا يقيس الاتجاه بل قوة الاتجاه. اشتراط أن يكون ADX فوق 20–25 يحذف جزءاً كبيراً من التقاطعات الكاذبة في الأسواق المتذبذبة.",
        "pitfalls_en": "ADX lags sudden V-shaped reversals, delaying entry after sharp bottoms.",
        "pitfalls_ar": "يتأخر ADX في الاستجابة للانعكاسات الحادة على شكل حرف V.",
        "entry_template": "EMA({fast}) > EMA({slow}) AND ADX({adx_period}) > {adx_min}",
        "exit_template": "EMA({fast}) < EMA({slow})",
        "params": [
            {"name": "fast", "label_en": "Fast EMA", "label_ar": "EMA السريع", "min": 5, "max": 30, "step": 1, "default": 12},
            {"name": "slow", "label_en": "Slow EMA", "label_ar": "EMA البطيء", "min": 20, "max": 100, "step": 5, "default": 35},
            {"name": "adx_period", "label_en": "ADX Period", "label_ar": "فترة ADX", "min": 7, "max": 28, "step": 1, "default": 14},
            {"name": "adx_min", "label_en": "Min ADX Strength", "label_ar": "الحد الأدنى لقوة ADX", "min": 12, "max": 35, "step": 1, "default": 20},
        ],
    },
    {
        "slug": "stochastic-pullback-rebound",
        "title_en": "Stochastic Oversold Rebound",
        "title_ar": "ارتداد مؤشر ستوكاستيك من التشبع البيعي",
        "difficulty": "intermediate",
        "category": "mean_reversion",
        "mode": "dsl",
        "default_ticker": "1010.SR",
        "formula_latex": r"\%K_t = 100 \cdot \frac{C_t - L_k}{H_k - L_k}, \quad \text{Entry: } \%K_t < \theta \land C_t > \text{EMA}_t(m)",
        "summary_en": "Identifies closes near the bottom of their recent high-low range inside a positive EMA trend.",
        "summary_ar": "يرصد الإغلاقات القريبة من أدنى النطاق السعري الحديث داخل اتجاه صاعد محمي بالمتوسط الأسي.",
        "intuition_en": "Stochastic %K normalizes where today's close sits within the recent high-low range, making it responsive to short-term liquidity sweeps.",
        "intuition_ar": "يقيس %K موقع الإغلاق الحالي داخل النطاق السعري الأخير، مما يجعله حساساً لعمليات جني الأرباح القصيرة.",
        "pitfalls_en": "Can fire multiple early signals during extended multi-week selloffs.",
        "pitfalls_ar": "قد يطلق إشارات مبكرة متكررة أثناء موجات البيع الممتدة لعدة أسابيع.",
        "entry_template": "STOCH_K({k_period}, {d_period}) < {oversold} AND CLOSE > EMA({trend_ema})",
        "exit_template": "STOCH_K({k_period}, {d_period}) > {overbought}",
        "params": [
            {"name": "k_period", "label_en": "%K Period", "label_ar": "فترة %K", "min": 5, "max": 21, "step": 1, "default": 14},
            {"name": "d_period", "label_en": "%D Smoothing", "label_ar": "تمهيد %D", "min": 2, "max": 7, "step": 1, "default": 3},
            {"name": "oversold", "label_en": "Oversold Level", "label_ar": "مستوى التشبع البيعي", "min": 10, "max": 35, "step": 5, "default": 25},
            {"name": "overbought", "label_en": "Exit Level", "label_ar": "مستوى الخروج", "min": 65, "max": 90, "step": 5, "default": 75},
            {"name": "trend_ema", "label_en": "Trend EMA", "label_ar": "متوسط الاتجاه EMA", "min": 30, "max": 150, "step": 10, "default": 60},
        ],
    },
    {
        "slug": "python-vol-capped-momentum",
        "title_en": "Volatility-Capped EMA Momentum (Python SDK)",
        "title_ar": "زخم EMA بسقف التقلب السنوي (Python SDK)",
        "difficulty": "advanced",
        "category": "momentum",
        "mode": "python",
        "default_ticker": "BZ=F",
        "formula_latex": r"\sigma_{\text{ann},t} = \sqrt{252}\,\text{std}(r_{t-19:t}), \quad \text{Entry: } \text{EMA}_f > \text{EMA}_s \land \sigma_{\text{ann},t} < \sigma_{\max}",
        "summary_en": "Python SDK strategy that enters EMA uptrends only when realized 20-day annualized volatility stays below a risk ceiling.",
        "summary_ar": "استراتيجية عبر Python SDK تدخل الاتجاه الصاعد فقط عندما يبقى التقلب السنوي الفعلي (20 يوماً) تحت سقف المخاطرة.",
        "intuition_en": "Volatility clustering means turbulent regimes carry disproportionate left-tail risk. Stepping aside when realized volatility spikes often improves Sharpe and Calmar ratios.",
        "intuition_ar": "تكتّل التقلب يعني أن فترات الاضطراب تحمل مخاطر ذيل أعلى. التنحي جانباً عند قفزات التقلب يرفع عادةً نسبتي شارب وكالمار.",
        "pitfalls_en": "Setting the volatility cap too tight can keep capital in cash during strong post-crisis rebounds.",
        "pitfalls_ar": "تضييق سقف التقلب أكثر من اللازم قد يُبقي المحفظة نقدية أثناء الارتدادات القوية بعد الأزمات.",
        "python_code": """def generate_signals(df, params):
    fast = int(params.get("fast", 10))
    slow = int(params.get("slow", 30))
    vol_cap = float(params.get("vol_cap", 0.35))

    ema_fast = indicators.ema(df["close"], fast)
    ema_slow = indicators.ema(df["close"], slow)
    ann_vol = df["close"].pct_change().rolling(20).std() * math.sqrt(252)

    entry = (ema_fast > ema_slow) & (ann_vol < vol_cap)
    exit_ = (ema_fast < ema_slow) | (ann_vol > vol_cap * 1.25)
    return entry, exit_""",
        "params": [
            {"name": "fast", "label_en": "Fast EMA", "label_ar": "EMA السريع", "min": 5, "max": 30, "step": 1, "default": 10},
            {"name": "slow", "label_en": "Slow EMA", "label_ar": "EMA البطيء", "min": 20, "max": 100, "step": 5, "default": 30},
            {"name": "vol_cap", "label_en": "Annualized Vol Cap", "label_ar": "سقف التقلب السنوي", "min": 0.15, "max": 0.70, "step": 0.05, "default": 0.35},
        ],
    },
    {
        "slug": "python-zscore-stat-arb",
        "title_en": "Statistical Z-Score Mean Reversion (Python SDK)",
        "title_ar": "الارتداد الإحصائي عبر Z-Score (Python SDK)",
        "difficulty": "advanced",
        "category": "mean_reversion",
        "mode": "python",
        "default_ticker": "SPY",
        "formula_latex": r"z_t = \frac{C_t - \mu_w}{\sigma_w}, \quad \text{Entry: } z_t < -z_{\text{in}} \land \text{RSI}_t(14) < 40, \quad \text{Exit: } z_t > z_{\text{out}}",
        "summary_en": "Combines a rolling statistical Z-Score of price with RSI confirmation to fade extreme short-term dislocations.",
        "summary_ar": "يدمج مقياس Z-Score الإحصائي المتحرك مع تأكيد RSI لاستغلال الانحرافات السعرية المتطرفة.",
        "intuition_en": "Standardizing price deviations into Z-scores lets a researcher apply consistent statistical thresholds across equities, ETFs, and commodities regardless of nominal share price.",
        "intuition_ar": "توحيد الانحراف السعري عبر Z-Score يسمح بتطبيق عتبات إحصائية موحدة على الأسهم والصناديق والسلع بغض النظر عن مستوى السعر الاسمي.",
        "pitfalls_en": "Structural regime breaks shift the true mean; always validate with Walk-Forward OOS folds.",
        "pitfalls_ar": "التغيرات الهيكلية في السوق تغيّر المتوسط الحقيقي؛ لذا يجب دائماً التحقق عبر Walk-Forward.",
        "python_code": """def generate_signals(df, params):
    win = int(params.get("window", 30))
    z_in = float(params.get("z_entry", -1.5))
    z_out = float(params.get("z_exit", 0.5))

    mean = df["close"].rolling(win).mean()
    std = df["close"].rolling(win).std().replace(0, np.nan)
    zscore = (df["close"] - mean) / std
    rsi = indicators.rsi(df["close"], 14)

    entry = (zscore < z_in) & (rsi < 42)
    exit_ = zscore > z_out
    return entry, exit_""",
        "params": [
            {"name": "window", "label_en": "Rolling Window", "label_ar": "النافذة الإحصائية", "min": 15, "max": 90, "step": 5, "default": 30},
            {"name": "z_entry", "label_en": "Entry Z-Score", "label_ar": "حد دخول Z-Score", "min": -2.5, "max": -0.8, "step": 0.1, "default": -1.5},
            {"name": "z_exit", "label_en": "Exit Z-Score", "label_ar": "حد خروج Z-Score", "min": 0.0, "max": 1.5, "step": 0.1, "default": 0.5},
        ],
    },
]


def get_module_by_slug(slug: str) -> dict[str, Any] | None:
    for m in LEARNING_MODULES:
        if m["slug"] == slug:
            return m
    return None


def _fmt_val(v: Any) -> str:
    if isinstance(v, float) and v.is_integer():
        return str(int(v))
    return str(v)


def render_module_rules(
    module: dict[str, Any], user_params: dict[str, Any] | None = None
) -> dict[str, Any]:
    """Resolve parameter defaults + user overrides and render DSL or Python payload."""
    resolved: dict[str, Any] = {}
    for p in module["params"]:
        pname = p["name"]
        raw = (user_params or {}).get(pname, p["default"])
        resolved[pname] = float(raw) if isinstance(p["default"], float) else int(round(float(raw)))

    if module["mode"] == "dsl":
        fmt_map = {k: _fmt_val(v) for k, v in resolved.items()}
        return {
            "mode": "dsl",
            "entry_dsl": module["entry_template"].format(**fmt_map),
            "exit_dsl": module["exit_template"].format(**fmt_map),
            "python_code": None,
            "params": resolved,
        }

    return {
        "mode": "python",
        "entry_dsl": None,
        "exit_dsl": None,
        "python_code": module["python_code"],
        "params": resolved,
    }
