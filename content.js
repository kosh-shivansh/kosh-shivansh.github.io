/* Kosh content: lessons, glossary, calendar, categories and changelog.
   Lessons are written for someone who knows nothing about finance yet. */
window.KOSH_CONTENT = {

VERSION: '1.1.0',

CHANGES: [
  { v: '1.0.0', date: '2026-12-08', text: 'First version: Money, Markets, Learn, Experiment, alerts.' },
  { v: '1.0.1', date: '2026-12-08', text: 'Install fix: Kosh installs as its own app on Android again.' },
  { v: '1.1.0', date: '2026-12-08', text: 'Kosh now has its own address, kosh-shivansh.github.io, fully separate from Base+.' }
],

/* spending categories; jar says which jar a spend comes out of */
CATS: [
  { id: 'canteen', n: 'Canteen & snacks', e: '🍪', jar: 'spend' },
  { id: 'food', n: 'Outside food & delivery', e: '🍔', jar: 'spend' },
  { id: 'travel', n: 'Travel', e: '🛺', jar: 'spend' },
  { id: 'study', n: 'Study & stationery', e: '📚', jar: 'spend' },
  { id: 'sport', n: 'Gym & sport', e: '🏸', jar: 'spend' },
  { id: 'fun', n: 'Fun & outings', e: '🎟️', jar: 'spend' },
  { id: 'care', n: 'Clothes & grooming', e: '👕', jar: 'spend' },
  { id: 'gifts', n: 'Gifts', e: '🎁', jar: 'spend' },
  { id: 'parts', n: 'Gadgets & parts', e: '🔧', jar: 'spend' },
  { id: 'fixed', n: 'Recharge & subscriptions', e: '📱', jar: 'fixed' },
  { id: 'other', n: 'Other', e: '•', jar: 'spend' }
],

JARS: [
  { id: 'spend', n: 'Spending', d: 'Everyday spending. The app turns it into a weekly number.' },
  { id: 'fixed', n: 'Fixed costs', d: 'Phone recharge and subscriptions that come every month.' },
  { id: 'goal', n: 'Goal', d: 'Money saved toward the one thing you want.' },
  { id: 'buffer', n: 'Buffer', d: 'For surprises: a medicine, a broken charger. Not for treats.' },
  { id: 'exp', n: 'Experiment', d: 'Money you are fine losing while you learn to invest. Real trades stay locked until you finish the lessons.' }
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
  jar: ['Jar', 'A labelled part of your money with one job, like "Spending" or "Goal". Money with a label is easier to keep for that job.'],
  pace: ['Pace', 'How fast you are spending this week compared with an even spread over 7 days. Ahead of pace means you are spending faster than your week allows.'],
  rollover: ['Roll-over', 'Money you did not spend last week is added to this week. Overspending last week takes a little from this week.'],
  buffer: ['Buffer', 'A small cushion for surprises, so one bad day does not break your whole month.'],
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
  learnfirst: ['Learn-first', 'A rule in Kosh: real trades of a type unlock only after its lesson and some paper trades of that type.'],
  rulebook: ['Rulebook', 'Your own rules for every trade, written before you trade, so emotions do not decide.'],
  winrate: ['Win rate', 'The share of your trades that made money. A high win rate can still lose money if the losses are bigger than the wins.'],
  repo: ['Repo rate', "The interest rate at which the RBI lends to banks. When it goes up, loans get costlier and bank FD rates usually rise."],
  cpi: ['CPI', 'Consumer Price Index: the official measure of inflation in India, published every month.'],
  rbi: ['RBI', 'Reserve Bank of India: the central bank that sets interest rates and regulates banks and UPI.'],
  sebi: ['SEBI', 'Securities and Exchange Board of India: the regulator for the stock market, brokers and mutual funds.'],
  gap: ['Unlogged gap', 'The difference between what your balance should be (from what you logged) and what it really is. It is usually spending you forgot to log.']
},

/* Lessons: each unlocks something. Text uses **bold** and [[word]] for "What's this?" links. */
LESSONS: [
{
  id: 'l1', n: 1, t: 'Money basics', min: 6, unlock: null,
  unlockText: 'Starts your path. Everything else builds on this.',
  body: [
    ['h', 'A budget is a plan, not a punishment'],
    ['p', 'A [[budget]] is deciding where your money goes **before** you spend it. Think of the mess menu: someone plans the whole week first, so nobody is surprised on Friday. Your ₹5,000 works the same way.'],
    ['p', 'Kosh splits your money into [[jar]]s on payday: Spending, Fixed costs, Goal, [[buffer]] and Experiment. Research on saving found that money split into labelled parts gets saved more often than one big pile. A label makes you stop and think before you take from it.'],
    ['h', 'Why ₹100 buys less every year'],
    ['p', '[[inflation]] means prices slowly rise. In October 2026, prices in India were about 6% higher than a year before. So a ₹100 plate of food costs about ₹106 a year later. Money that just sits still quietly loses buying power.'],
    ['h', 'Making money work: interest and compounding'],
    ['p', 'When you keep money in a bank, the bank pays you [[interest]]. [[compounding]] is earning on your earnings too. ₹1,000 growing at 7% a year becomes ₹1,070 after one year. The next year you earn 7% on ₹1,070, not ₹1,000. After 10 years it is about ₹1,967, almost double.'],
    ['tip', 'Shortcut, the Rule of 72: divide 72 by the yearly rate to get the years to double. At 6% a year money doubles in about 12 years (72 ÷ 6). At 9%, about 8 years.'],
    ['h', 'What this means for you'],
    ['p', 'Step 1 is always the same: know where your money goes (log it), give every rupee a jar, keep a small buffer. Investing comes after, with money you have planned for it.']
  ],
  recap: ['A budget is a plan made before spending.', 'Labelled jars help money stay where you put it.', 'Inflation: prices rise, so idle money loses value.', 'Compounding: earn on your earnings. Rule of 72 for doubling time.'],
  quiz: [
    { q: 'What is a budget?', o: ['A list of what you already spent', 'A plan for your money made before you spend it', 'A bank account', 'A type of loan'], a: 1, why: 'A budget decides where money goes in advance. Logging what you spent is tracking, which helps you make the budget.' },
    { q: 'Inflation is about 6% a year. A ₹200 snack today will cost about how much next year?', o: ['₹206', '₹212', '₹260', '₹200'], a: 1, why: '6% of ₹200 is ₹12, so about ₹212.' },
    { q: '₹1,000 grows at 10% a year with compounding. How much after 2 years?', o: ['₹1,200', '₹1,210', '₹1,100', '₹2,000'], a: 1, why: 'Year 1: ₹1,000 + ₹100 = ₹1,100. Year 2: ₹1,100 + ₹110 = ₹1,210. The extra ₹10 is compounding.' }
  ]
},
{
  id: 'l2', n: 2, t: 'Shares, the stock market and the Nifty', min: 7, unlock: 'watch',
  unlockText: 'Unlocks your watchlist: track any company on the NSE.',
  body: [
    ['h', 'A share is a tiny piece of a company'],
    ['p', 'Imagine 10 friends each put ₹100 into a ₹1,000 juice stall. Each friend owns 1/10 of it: one [[share]]. If the stall becomes popular and is now worth ₹2,000, each share is worth ₹200. If it does badly, each share is worth less. Big companies like Reliance or Infosys are split into crores of shares that anyone can buy.'],
    ['h', 'The stock market is a marketplace'],
    ['p', 'Shares are bought and sold on a [[exchange]]. India has two: the [[nse]] and the BSE. Prices move every second because buyers and sellers keep agreeing on new prices, a bit like an auction. Good news (more profit, a big order) usually pushes a price up; bad news pushes it down. Mood matters too, which is why prices can swing even when nothing changes in the company.'],
    ['h', 'The Nifty and the Sensex are class averages'],
    ['p', 'An [[index]] tracks a whole basket of companies with one number. The [[nifty]] follows 50 of the biggest companies on the NSE; the [[sensex]] follows 30 big ones on the BSE. When people say "the market went up 1% today", they usually mean the Nifty did.'],
    ['p', 'Prices can move a lot. In 2026 the Nifty fell almost 16% from its January high to its October low, then rose more than 13% in November alone. Nobody reliably knows which way the next move goes.'],
    ['h', 'How people actually buy shares'],
    ['p', 'You need a [[broker]] (an app like Zerodha, Groww or Angel One), which opens a [[demat]] account to hold your shares. You need to be 18 and have PAN and Aadhaar for the KYC check. You do not need one yet: Kosh lets you practise with fake money first.']
  ],
  recap: ['A share is a small piece of ownership in a company.', 'NSE and BSE are the marketplaces; prices move with news and mood.', 'Nifty 50 = 50 big NSE companies; Sensex = 30 big BSE companies.', 'Broker app + demat account are how you buy for real.'],
  quiz: [
    { q: 'Owning one share of a company means you…', o: ['Lent the company money', 'Own a small piece of the company', 'Work for the company', 'Get a fixed salary from it'], a: 1, why: 'A share is part-ownership. Lending money to a company is a bond, a different thing.' },
    { q: 'What is the Nifty 50?', o: ['A bank', 'A single company', 'An index that tracks 50 big NSE companies', 'A type of tax'], a: 2, why: 'It is one number that moves with a basket of 50 large companies, like a class average.' },
    { q: 'The Nifty is up 1% today. What does that tell you?', o: ['Every share in India went up 1%', 'The basket of the 50 Nifty companies is worth about 1% more than yesterday', 'You made 1% profit', 'Interest rates went up'], a: 1, why: 'Some of the 50 may have fallen; the index moves with the whole basket, weighted toward the biggest companies.' }
  ]
},
{
  id: 'l3', n: 3, t: 'Mutual funds and index funds', min: 7, unlock: 'fund',
  unlockText: 'Unlocks paper trading in funds.',
  body: [
    ['h', 'Pooling money with thousands of people'],
    ['p', 'A [[mf]] is like hostel friends pooling money for one big bulk order instead of each buying alone. Thousands of people put money in, and a professional invests the whole pool across many companies. You own a slice of the pool, counted in units.'],
    ['p', 'The price of one unit is the [[nav]]. It is worked out once a day after the market closes, so it is not live like a share price.'],
    ['h', 'Active funds versus index funds'],
    ['p', 'An active fund has a manager who picks shares to try to beat the market. An [[indexfund]] just copies an index such as the Nifty 50, so it costs less to run. Over the ten years to June 2026, more than 70% of active funds in India did worse than their index in every category that was measured.'],
    ['p', 'Every fund charges a yearly fee, its [[expense]]. Lower is better, because the fee comes out of your money every year. The [[direct]] version of a fund skips the middleman and costs less than the Regular version.'],
    ['h', 'SIP: a little every month'],
    ['p', 'A [[sip]] puts a fixed amount into a fund every month on its own. When prices are low, your fixed amount buys more units; when they are high, it buys fewer. Many big fund houses accept SIPs from ₹100, and first-time investors can start a ₹250 "Chhoti SIP" that can be stopped any time.'],
    ['h', 'Risk and tax, simply'],
    ['p', 'Funds that buy shares can fall in a bad year, so they suit money you will not need for years. Profit on equity funds sold within 12 months is a [[stcg]]; after 12 months it is a [[ltcg]]. As a student with no other taxable income, small gains like yours should fall under the basic exemption, so the tax is likely ₹0. Kosh keeps the records you would need.']
  ],
  recap: ['A mutual fund pools many people\'s money into many companies.', 'NAV = price of one unit, set once a day.', 'Index funds copy an index and cost less; most active funds trail their index over 10 years.', 'SIP = fixed amount every month; can start from ₹100 to ₹250.'],
  quiz: [
    { q: 'What is the NAV of a fund?', o: ['The fund manager\'s salary', 'The price of one unit, set once a day', 'The profit you made', 'A tax'], a: 1, why: 'NAV is the per-unit price, calculated after the market closes each day.' },
    { q: 'What does an index fund do?', o: ['Picks the best shares each week', 'Copies an index like the Nifty 50', 'Only buys gold', 'Guarantees profit'], a: 1, why: 'It holds the same companies as the index, so it moves with it and costs less to run.' },
    { q: 'Your SIP puts in ₹500 when the NAV is ₹50. How many units do you get?', o: ['5', '50', '10', '25'], a: 2, why: '₹500 ÷ ₹50 per unit = 10 units.' }
  ]
},
{
  id: 'l4', n: 4, t: 'How a trade works: orders, charges and tax', min: 8, unlock: 'stock',
  unlockText: 'Unlocks paper trading in shares you hold.',
  body: [
    ['h', 'Placing an order'],
    ['p', 'To buy, you choose the share, how many, and the order type. A [[market_order]] buys right now at the current price. A [[limit_order]] buys only at your price or better, so it might not happen at all.'],
    ['p', 'Buying to keep is [[delivery]]: the shares go into your demat and stay there. Buying and selling the same day is [[intraday]], which is lesson 5.'],
    ['h', 'Plan the exit before you enter'],
    ['p', 'Before buying, write down your [[stop]] (where you will get out if it goes wrong) and your [[target]] (where you will take profit). Decide the most you are willing to lose on one trade. Doing this before the trade keeps emotions out of it later.'],
    ['h', 'Charges: small trades pay the most'],
    ['p', 'Every trade has [[charges]]: [[stt]] (0.1% on both buying and selling for delivery), small exchange and SEBI fees, GST, stamp duty, and a [[dp]] when you sell. The DP charge is fixed: about ₹15 at Zerodha and ₹22 at Groww, per company per day.'],
    ['ex', 'Example: you buy 2 shares at ₹250 (₹500) and later sell at ₹275 (₹550). Profit before charges: ₹50. Charges: about ₹0.60 when buying and about ₹15.90 when selling, mostly the DP charge. Profit after charges: about ₹33.50. A third of the profit is gone, only because the trade was small.'],
    ['tip', 'Shortcut: the DP charge is per company per day, not per share. Selling ₹5,000 of one share costs the same DP charge as selling ₹500 of it.'],
    ['h', 'Tax, simply'],
    ['p', 'Profit on shares sold within 12 months is a short-term gain (normally 20% tax); after 12 months it is long-term (12.5%, and only above ₹1.25 lakh of gains a year). With no other income, your small gains should fall under the basic exemption, so the tax is likely ₹0. Keep records anyway: Kosh does it for you.']
  ],
  recap: ['Market order = now at current price; limit order = only at your price.', 'Write the stop, target and maximum loss before buying.', 'The DP charge is fixed per company per day, so small sales lose a big share of profit.', 'Short-term gains 20%, long-term 12.5% above ₹1.25 lakh; likely ₹0 for you with no other income.'],
  quiz: [
    { q: 'What is a limit order?', o: ['Buy immediately at any price', 'Buy only at your chosen price or better', 'A limit on how many shares exist', 'A broker\'s fee'], a: 1, why: 'A limit order waits for your price. A market order fills right away.' },
    { q: 'Which charge is a fixed rupee amount every time you sell a company\'s shares from your demat?', o: ['STT', 'Stamp duty', 'DP charge', 'GST'], a: 2, why: 'The DP charge is fixed per company per day (about ₹15 to ₹22), whatever the amount.' },
    { q: 'You buy for ₹1,000, sell for ₹1,100, and charges total ₹17. What is your profit?', o: ['₹100', '₹83', '₹117', '₹17'], a: 1, why: '₹1,100 − ₹1,000 = ₹100 before charges; ₹100 − ₹17 = ₹83.' }
  ]
},
{
  id: 'l5', n: 5, t: 'Same-day (intraday) trading', min: 7, unlock: 'intraday',
  unlockText: 'Unlocks paper intraday trading.',
  body: [
    ['h', 'What it is'],
    ['p', '[[intraday]] means you buy and sell the same share on the same day. If you forget to sell, the broker sells it for you before the market closes at 3:30 pm.'],
    ['h', 'Leverage makes everything bigger'],
    ['p', 'Brokers often let intraday traders trade with more money than they have, which is [[leverage]]. With ₹1,000 and 5 times leverage you control ₹5,000 of shares. If the price falls 2%, you lose ₹100, which is 10% of your own money. Gains grow the same way, but so do losses.'],
    ['h', 'What the data says'],
    ['p', 'SEBI studied intraday traders in 2022 to 2023: about 7 in 10 lost money. Among traders under 30, 76% lost. Those who traded very often (500+ trades a year) did worse, about 80% losing. On top of their losses, losing traders paid trading costs equal to another 57% of what they lost.'],
    ['p', 'Why so hard? You are up against professionals and computer programs that are faster, the costs add up with every trade, and quick decisions invite emotion.'],
    ['h', 'If you practise it (paper only at first)'],
    ['p', 'Set rules before the day starts: the most you will lose on one trade, the most trades in a day, always a [[stop]], and stop for the day after two losses. Kosh checks every paper trade against your [[rulebook]].']
  ],
  recap: ['Intraday = buy and sell on the same day; auto-sold before 3:30 pm.', 'Leverage multiplies gains and losses.', 'About 7 in 10 intraday traders lost money in SEBI\'s study; 76% of young ones.', 'Rules first: max loss, max trades, always a stop.'],
  quiz: [
    { q: 'What is intraday trading?', o: ['Holding shares for years', 'Buying and selling the same share on the same day', 'Investing through a SIP', 'Buying gold'], a: 1, why: 'Intraday positions are closed the same day, by you or by the broker.' },
    { q: 'You use ₹1,000 with 5× leverage. The price falls 2%. How much of your money do you lose?', o: ['₹20 (2%)', '₹100 (10%)', '₹50 (5%)', '₹0'], a: 1, why: '5 × ₹1,000 = ₹5,000 position; 2% of ₹5,000 = ₹100, which is 10% of your ₹1,000.' },
    { q: 'In SEBI\'s 2022–23 study, roughly how many intraday traders lost money?', o: ['1 in 10', '3 in 10', '7 in 10', 'None'], a: 2, why: 'About 71% of intraday traders made a net loss.' }
  ]
},
{
  id: 'l6', n: 6, t: 'Options and futures (F&O), from zero', min: 9, unlock: 'option',
  unlockText: 'Unlocks paper trading in Nifty options.',
  body: [
    ['h', 'Contracts that follow something else'],
    ['p', 'A [[derivative]] is a contract whose price comes from something else, the way a match ticket\'s resale price depends on how exciting the match is. F&O on the Nifty follow the Nifty.'],
    ['h', 'Futures: a fixed-price deal for later'],
    ['p', '[[future]] contracts are agreements to buy or sell at a fixed price on a later date. They are traded in [[lot]]s. One Nifty lot has been 65 units since January 2026, so with the Nifty near 25,700 one lot controls about ₹16.7 lakh. That is far beyond a student budget.'],
    ['h', 'Options: paying for a choice'],
    ['p', 'An [[option]] gives you the right, but not the duty, to buy or sell at a fixed [[strike]] before [[expiry]]. A [[call]] gains when the price rises; a [[put]] gains when it falls. You pay a [[premium]] for this right.'],
    ['ex', 'Analogy: you pay a ₹500 token to hold a second-hand bike at ₹50,000 for a month. If bikes like it start selling for ₹55,000, your token is valuable. If prices fall, you walk away and lose only the ₹500. A buyer of an option can lose at most the premium paid.'],
    ['p', 'For the Nifty, you pay premium × 65 for one lot. An option priced at ₹100 costs ₹6,500, more than a month of your money. Options also lose value every day as expiry gets closer, which is [[decay]]. Many end up worth zero.'],
    ['h', 'What the data says'],
    ['p', 'In SEBI\'s data for 2025 to 2026, about 89% of F&O traders under 30 lost money. Experience did not help: about 91% of first-year traders lost, and over 95% of those trading four or more years in a row. Sellers of options can lose far more than the premium, which is why Kosh keeps F&O in paper mode at your budget.']
  ],
  recap: ['Derivatives follow the price of something else.', 'One Nifty lot = 65 units; a futures lot controls about ₹16.7 lakh.', 'Call gains if price rises, put gains if it falls; buyer\'s max loss = premium × 65.', 'Time decay eats option value; about 89% of under-30 F&O traders lost money.'],
  quiz: [
    { q: 'A call option gives you…', o: ['A duty to buy', 'The right to buy at the strike price', 'The right to sell at the strike price', 'A share of the company'], a: 1, why: 'A call is the right, not the duty, to buy at the strike. A put is the right to sell.' },
    { q: 'You buy 1 lot of a Nifty call at a premium of ₹40. What is the most you can lose (before charges)?', o: ['₹40', '₹2,600', '₹16.7 lakh', 'Unlimited'], a: 1, why: '₹40 × 65 units = ₹2,600. A buyer can lose at most the premium paid.' },
    { q: 'As an option gets closer to expiry, its time value usually…', o: ['Grows', 'Stays the same', 'Shrinks', 'Doubles'], a: 2, why: 'Time decay: less time left means less value, like melting ice.' }
  ]
}
],

/* how many paper trades unlock real trades of a type under learn-first */
REAL_NEEDS: { fund: 3, stock: 10, intraday: 10, option: 10 },

TYPES: {
  fund: { n: 'Funds', lesson: 'l3', d: 'Mutual and index funds at their daily NAV.' },
  stock: { n: 'Shares to hold', lesson: 'l4', d: 'Buy shares and keep them.' },
  intraday: { n: 'Intraday', lesson: 'l5', d: 'Buy and sell the same day.' },
  option: { n: 'Nifty options', lesson: 'l6', d: 'Calls and puts, 65 units per lot. Enter the premium you see.' }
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
