/* Kosh content: categories, boxes, the app guide, calendar, word list, trade settings and changelog. */
window.KOSH_CONTENT = {

VERSION: '2.0.0',

CHANGES: [
  { v: '1.0.0', date: '2026-12-08', text: 'First version: Money, Markets, Learn, Experiment, alerts.' },
  { v: '1.0.1', date: '2026-12-08', text: 'Install fix: Kosh installs as its own app on Android again.' },
  { v: '1.1.0', date: '2026-12-08', text: 'Kosh now has its own address, kosh-shivansh.github.io, fully separate from Base+.' },
  { v: '2.0.0', date: '2026-12-08', text: 'Finished Kosh: six money boxes, safe-to-spend today, bills, plans, goals queue, wishlist timer, bill splitting, history and year review. Lessons removed.' }
],

/* spending categories (for seeing where money went; the box decides which money paid) */
CATS: [
  { id: 'canteen', n: 'Canteen & snacks', e: '🍪', kind: 'need' },
  { id: 'food', n: 'Outside food & delivery', e: '🍔', kind: 'want' },
  { id: 'travel', n: 'Travel', e: '🛺', kind: 'need' },
  { id: 'study', n: 'Study & stationery', e: '📚', kind: 'culture' },
  { id: 'fun', n: 'Fun & outings', e: '🎟️', kind: 'experience' },
  { id: 'sport', n: 'Gym & sport', e: '🏸', kind: 'need' },
  { id: 'care', n: 'Clothes & grooming', e: '👕', kind: 'thing' },
  { id: 'parts', n: 'Gadgets & parts', e: '🔧', kind: 'thing' },
  { id: 'gifts', n: 'Gifts & treats for others', e: '🎁', kind: 'others' },
  { id: 'health', n: 'Medicine & health', e: '💊', kind: 'need' },
  { id: 'fixed', n: 'Recharge & subscriptions', e: '📱', kind: 'need' },
  { id: 'other', n: 'Other', e: '•', kind: 'want' }
],

/* the six boxes every rupee goes into on payday */
BOXES: [
  { id: 'safety', n: 'Safety', e: '🛟', d: 'For real surprises: medicine, a broken charger. First aim one month of spending, then up to six.' },
  { id: 'goal', n: 'Goal', e: '🎯', d: 'Your one focus goal. Other goals wait in a queue.' },
  { id: 'fixed', n: 'Bills', e: '📱', d: 'Recharge, subscriptions and anything that repeats, including bills that come every few months.' },
  { id: 'plans', n: 'Plans', e: '🎟️', d: 'Spends you have already decided, with a date: a movie, a trip, a birthday.' },
  { id: 'free', n: 'Free', e: '🪙', d: 'Everyday money. Kosh spreads it over the days until payday and shows what is safe to spend today.' },
  { id: 'exp', n: 'Experiment', e: '🧪', d: 'Trading money you are fine losing. Capped, and it opens once Safety holds one month.' }
],

/* the in-app guide: how Kosh works (not finance lessons) */
GUIDE: [
  ['The one number', 'Home shows what is safe to spend today: your Free money left, divided by the days until payday, minus what you spent today. Spend less and later days get more.'],
  ['Logging takes 3 taps', 'Long-press the Kosh icon and pick Add, or tap + Add. Type the amount, then tap a suggestion or a category. Undo stays on screen for 5 seconds.'],
  ['Six boxes', 'On payday every rupee goes into a box: Safety, Goal, Bills, Plans, Free and Experiment. Free gets whatever is left, so nothing is without a job.'],
  ['Bills and plans', 'Bills come due on their day: tap Paid. Plans are spends you decided ahead, like a movie on Saturday: tap Done on the day. Leftover plan money goes back to the Plans box.'],
  ['Moving money', 'Overspent? Move money between boxes in Plan → Move money. Nothing is lost; Kosh just records where it came from.'],
  ['Wanting something', 'Tap "I want…" to park it. Kosh waits 1 day (under ₹1,000), 7 days (under ₹3,000) or 30 days, then asks if you still want it.'],
  ['Splitting a bill', 'In the log, open More and tick Split. Your share is logged, and friends who owe you go on the owe list with a reminder.'],
  ['Sunday, 2 minutes', 'Type your GPay balance and cash. Kosh shows anything you forgot to log, how the week went, and lets you send money you did not need to your goal.'],
  ['Payday, 5 minutes', 'Kosh fills in last month\'s split. Check it, change anything, save. It also asks one thing to do better this month.'],
  ['Where things are', 'Home is for every day. Plan holds the boxes, goals, bills, plans, wishlist and owe list. History is every rupee, searchable. Markets and Trades are for investing.']
],

/* dates that matter. Personal dates (payday, Sunday check) are added by the app. */
CALENDAR: [
  { date: '2026-12-14', t: 'Inflation (CPI) for November is published', g: 'cpi' },
  { date: '2027-02-01', t: 'Union Budget: tax rules for investors can change', g: 'budget' },
  { date: '2027-02-05', t: 'RBI interest-rate decision (meeting 3 to 5 Feb)', g: 'repo' }
],

/* "What's this?" — one simple explanation per word */
GLOSSARY: {
  budget: ['Budget', 'A plan for your money made before you spend it. Like deciding the mess menu for the week before the week starts.'],
  jar: ['Box', 'A labelled part of your money with one job, like "Free" or "Goal". Money with a label is easier to keep for that job.'],
  box: ['Box', 'A labelled part of your money with one job, like "Free" or "Goal". Money with a label is easier to keep for that job.'],
  safe: ['Safe to spend today', 'Free money left ÷ days until payday, minus what you already spent today. Spend less and later days get more.'],
  sinking: ['Bill set-aside', 'For a bill that comes every few months, Kosh puts a little in the Bills box every month so the money is there on the day.'],
  pace: ['Pace', 'How fast you are spending this week compared with an even spread over 7 days. Ahead of pace means you are spending faster than your week allows.'],
  rollover: ['Roll-over', 'Money you did not spend last week is added to this week. Overspending last week takes a little from this week.'],
  buffer: ['Safety', 'Money kept for real surprises, so one bad day does not break your whole month.'],
  inflation: ['Inflation', 'Prices going up over time. If inflation is 6%, something that cost ₹100 last year costs about ₹106 now.'],
  interest: ['Interest', 'Money paid for the use of money. A bank pays you interest for keeping money with it; a loan makes you pay interest.'],
  compounding: ['Compounding', 'Earning returns on your earlier returns too. Like a snowball: the bigger it gets, the more snow it picks up each roll.'],
  share: ['Share', 'A tiny piece of a company. If the company does well, your piece is usually worth more; if it does badly, less.'],
  stock: ['Stock', 'Another word for shares of a company.'],
  exchange: ['Stock exchange', 'The marketplace where shares are bought and sold. India has two big ones: NSE and BSE.'],
  nse: ['NSE', 'National Stock Exchange of India, the biggest stock marketplace in India.'],
  index: ['Index', 'One number that tracks a basket of companies, like a class average tracks a whole class.'],
  nifty: ['Nifty 50', "An index of 50 of the biggest companies on the NSE. If it is up 1%, the basket of those 50 companies is worth 1% more than yesterday."],
  sensex: ['Sensex', 'An index of 30 big companies on the BSE, the older Indian stock exchange.'],
  banknifty: ['Nifty Bank', 'An index of the biggest bank shares on the NSE.'],
  vix: ['India VIX', "The market's fear meter. Higher means people expect bigger price swings soon."],
  broker: ['Broker', 'The company whose app you use to buy and sell shares, like Zerodha, Groww or Angel One.'],
  demat: ['Demat account', 'A digital locker that holds your shares. Your broker opens it for you.'],
  mf: ['Mutual fund', 'A pool of money from many people that a professional invests in many companies at once.'],
  indexfund: ['Index fund', 'A mutual fund that simply copies an index, such as the Nifty 50, instead of picking shares. Usually cheaper.'],
  nav: ['NAV', 'The price of one unit of a mutual fund. It is worked out once a day after the market closes, not live.'],
  sip: ['SIP', 'Systematic Investment Plan: putting a fixed amount into a fund every month, automatically.'],
  expense: ['Expense ratio', "The fund's yearly fee, taken as a small percentage of your money. Lower is better."],
  direct: ['Direct plan', 'The version of a mutual fund bought straight from the fund house, without a middleman fee. Cheaper than the Regular plan.'],
  delivery: ['Delivery', 'Buying shares to keep in your demat account, for days, months or years.'],
  intraday: ['Intraday', 'Buying and selling the same share on the same day. The broker sells it for you before the market closes if you have not.'],
  market_order: ['Market order', 'Buy or sell right now at whatever the current price is.'],
  limit_order: ['Limit order', 'Buy or sell only at your chosen price or better. It may never fill if the price never gets there.'],
  stop: ['Stop loss', 'The price where you will get out to stop a loss from growing. You decide it before you buy.'],
  target: ['Target', 'The price where you plan to take your profit.'],
  stt: ['STT', 'Securities Transaction Tax: a small government tax on every share or F&O trade.'],
  dp: ['DP charge', 'A fixed fee (about ₹15 to ₹22) every time you sell a share from your demat, per company per day. It hurts small trades most.'],
  brokerage: ['Brokerage', "The broker's fee for a trade. Many brokers charge ₹0 for delivery and up to ₹20 per order for intraday and F&O."],
  charges: ['Charges', 'All the small fees and taxes on a trade added together: brokerage, STT, exchange fees, GST, stamp duty and DP charges.'],
  breakeven: ['Breakeven', 'The price you must sell at just to get back what you paid, after all charges.'],
  pnl: ['P&L', 'Profit and loss: how much you made or lost.'],
  stcg: ['Short-term gain', 'Profit on shares or equity funds sold within 12 months. Normally taxed at 20%, but small gains can be covered by the basic exemption if you have no other income.'],
  ltcg: ['Long-term gain', 'Profit on shares or equity funds held more than 12 months. Taxed at 12.5% only above ₹1.25 lakh of gains a year.'],
  leverage: ['Leverage', 'Trading with more money than you have, using money the broker lends for the day. It makes gains and losses bigger.'],
  fno: ['F&O', 'Futures and options: contracts whose value comes from something else, like the Nifty. Big sizes, fast losses.'],
  derivative: ['Derivative', 'A contract whose price comes from something else, the way a cricket ticket price depends on the match.'],
  future: ['Futures', 'An agreement to buy or sell something at a fixed price on a future date.'],
  option: ['Option', 'The right, but not the duty, to buy or sell at a fixed price before a date. You pay a premium for that right.'],
  call: ['Call (CE)', 'An option that gains when the price goes up. It is the right to buy at the strike price.'],
  put: ['Put (PE)', 'An option that gains when the price goes down. It is the right to sell at the strike price.'],
  strike: ['Strike price', 'The fixed price written into an option.'],
  premium: ['Premium', 'The price of an option. For the Nifty you pay premium × 65 for one lot.'],
  lot: ['Lot', 'The fixed bundle size F&O is traded in. One Nifty lot is 65 units since January 2026.'],
  expiry: ['Expiry', 'The last day an option or future exists. Many options end up worth zero on expiry.'],
  decay: ['Time decay', 'Options lose value every day as expiry gets closer, like ice melting.'],
  paper: ['Paper trade', 'A pretend trade at real prices with fake money. Same steps, no real loss.'],
  learnfirst: ['Practice-first', 'A rule in Kosh: real trades of a type unlock after some practice trades of that type. You can switch it off in Settings.'],
  rulebook: ['Rulebook', 'Your own rules for every trade, written before you trade, so emotions do not decide.'],
  winrate: ['Win rate', 'The share of your trades that made money. A high win rate can still lose money if the losses are bigger than the wins.'],
  repo: ['Repo rate', "The interest rate at which the RBI lends to banks. When it goes up, loans get costlier and bank FD rates usually rise."],
  cpi: ['CPI', 'Consumer Price Index: the official measure of inflation in India, published every month.'],
  rbi: ['RBI', 'Reserve Bank of India: the central bank that sets interest rates and regulates banks and UPI.'],
  sebi: ['SEBI', 'Securities and Exchange Board of India: the regulator for the stock market, brokers and mutual funds.'],
  gap: ['Unlogged gap', 'The difference between what your balance should be (from what you logged) and what it really is. It is usually spending you forgot to log.']
},

/* how many practice trades unlock real trades of a type under the practice-first rule */
REAL_NEEDS: { fund: 3, stock: 10, intraday: 10, option: 10 },

TYPES: {
  fund: { n: 'Funds', d: 'Mutual and index funds at their daily NAV.' },
  stock: { n: 'Shares to hold', d: 'Buy shares and keep them.' },
  intraday: { n: 'Intraday', d: 'Buy and sell the same day.' },
  option: { n: 'Nifty options', d: 'Calls and puts, 65 units per lot. Enter the premium you see.' }
},

/* charges at Zerodha's published NSE rates, December 2026 (used as a reference broker) */
RATES: {
  asOf: 'Dec 2026',
  gst: 0.18, sebi: 10 / 1e7,
  stock: { brok: 0, sttBuy: 0.001, sttSell: 0.001, txn: 0.0000307, stampBuy: 0.00015, dp: 15.34 },
  intraday: { brokPct: 0.0003, brokMax: 20, sttBuy: 0, sttSell: 0.00025, txn: 0.0000307, stampBuy: 0.00003, dp: 0 },
  option: { brokFlat: 20, sttBuy: 0, sttSell: 0.0015, txn: 0.0003553, stampBuy: 0.00003, dp: 0 },
  fund: { stampBuy: 0.00005, sttSell: 0.00001 }
},

LOT: 65
};
