import rawMeaningsEn from './kanjiMeaningsEn.json';
import { ALL_KANJI } from './index';
import { KanjiItem } from '../types/kanji';
import { AppLanguage } from '../types/tracking';

export type TopicGroupId = 'work' | 'people' | 'study' | 'life' | 'nature' | 'action';

export interface TopicSubGroup {
  id: string; // e.g. 'work.1'
  num: number; // 1..5
  groupId: TopicGroupId;
  label: Record<AppLanguage, string>;
}

export interface TopicMajorGroup {
  id: TopicGroupId;
  icon: 'briefcase' | 'users' | 'book' | 'home' | 'trees' | 'compass';
  label: Record<AppLanguage, string>;
  subGroups: TopicSubGroup[];
}

export const TOPIC_TAXONOMY: TopicMajorGroup[] = [
  {
    id: 'work',
    icon: 'briefcase',
    label: {
      vi: 'Công việc, Kinh tế & Xã hội',
      en: 'Work, Economy & Society',
      ja: '仕事・経済・社会',
    },
    subGroups: [
      {
        id: 'work.1',
        num: 1,
        groupId: 'work',
        label: {
          vi: 'Công việc & Công sở',
          en: 'Jobs, Office & Careers',
          ja: '仕事・職場・職業',
        },
      },
      {
        id: 'work.2',
        num: 2,
        groupId: 'work',
        label: {
          vi: 'Kinh tế, Tài chính & Thương mại',
          en: 'Economy, Finance & Trade',
          ja: '経済・金融・商業',
        },
      },
      {
        id: 'work.3',
        num: 3,
        groupId: 'work',
        label: {
          vi: 'Chính trị, Pháp lý & Quản trị',
          en: 'Politics, Law & Governance',
          ja: '政治・法律・行政',
        },
      },
      {
        id: 'work.4',
        num: 4,
        groupId: 'work',
        label: {
          vi: 'Xã hội, Tổ chức & Quốc gia',
          en: 'Society, Organizations & Nations',
          ja: '社会・組織・国家',
        },
      },
      {
        id: 'work.5',
        num: 5,
        groupId: 'work',
        label: {
          vi: 'Kỹ thuật, Sản xuất & Hợp đồng',
          en: 'Industry, Craft & Agreements',
          ja: '技術・製造・契約',
        },
      },
    ],
  },
  {
    id: 'people',
    icon: 'users',
    label: {
      vi: 'Con người, Gia đình & Sức khỏe',
      en: 'People, Family & Health',
      ja: '人・家族・健康',
    },
    subGroups: [
      {
        id: 'people.1',
        num: 1,
        groupId: 'people',
        label: {
          vi: 'Con người & Nhân vật',
          en: 'People & Social Roles',
          ja: '人間・人物',
        },
      },
      {
        id: 'people.2',
        num: 2,
        groupId: 'people',
        label: {
          vi: 'Gia đình & Hôn nhân',
          en: 'Family & Relationships',
          ja: '家族・結婚',
        },
      },
      {
        id: 'people.3',
        num: 3,
        groupId: 'people',
        label: {
          vi: 'Cơ thể & Giác quan',
          en: 'Body & Senses',
          ja: '身体・感覚',
        },
      },
      {
        id: 'people.4',
        num: 4,
        groupId: 'people',
        label: {
          vi: 'Sức khỏe & Y tế',
          en: 'Health & Medicine',
          ja: '健康・医療',
        },
      },
      {
        id: 'people.5',
        num: 5,
        groupId: 'people',
        label: {
          vi: 'Tâm lý, Cảm xúc & Đạo đức',
          en: 'Emotions, Spirit & Ethics',
          ja: '感情・心理・道徳',
        },
      },
    ],
  },
  {
    id: 'study',
    icon: 'book',
    label: {
      vi: 'Học tập, Tư duy & Giao tiếp',
      en: 'Study, Thinking & Communication',
      ja: '学習・思考・言語',
    },
    subGroups: [
      {
        id: 'study.1',
        num: 1,
        groupId: 'study',
        label: {
          vi: 'Học tập & Trường lớp',
          en: 'Education & School',
          ja: '学習・学校・試験',
        },
      },
      {
        id: 'study.2',
        num: 2,
        groupId: 'study',
        label: {
          vi: 'Ngôn ngữ, Văn chương & Nghệ thuật',
          en: 'Language, Literature & Arts',
          ja: '言語・文学・芸術',
        },
      },
      {
        id: 'study.3',
        num: 3,
        groupId: 'study',
        label: {
          vi: 'Giao tiếp, Báo chí & Thông tin',
          en: 'Communication & Media',
          ja: '会話・報道・情報',
        },
      },
      {
        id: 'study.4',
        num: 4,
        groupId: 'study',
        label: {
          vi: 'Tư duy, Nhận thức & Kế hoạch',
          en: 'Thinking, Logic & Planning',
          ja: '思考・判断・計画',
        },
      },
      {
        id: 'study.5',
        num: 5,
        groupId: 'study',
        label: {
          vi: 'Khoa học & Học thuật nâng cao',
          en: 'Science & Advanced Academics',
          ja: '科学・学術・宗教',
        },
      },
    ],
  },
  {
    id: 'life',
    icon: 'home',
    label: {
      vi: 'Đời sống, Nhà cửa & Ẩm thực',
      en: 'Daily Life, Home & Food',
      ja: '生活・住居・飲食',
    },
    subGroups: [
      {
        id: 'life.1',
        num: 1,
        groupId: 'life',
        label: {
          vi: 'Nhà cửa & Kiến trúc',
          en: 'Home, Rooms & Buildings',
          ja: '住居・建物・空間',
        },
      },
      {
        id: 'life.2',
        num: 2,
        groupId: 'life',
        label: {
          vi: 'Ẩm thực & Ăn uống',
          en: 'Food, Drink & Cooking',
          ja: '食事・料理・味',
        },
      },
      {
        id: 'life.3',
        num: 3,
        groupId: 'life',
        label: {
          vi: 'Trang phục & Đồ dùng',
          en: 'Clothing & Everyday Items',
          ja: '衣服・日用品・道具',
        },
      },
      {
        id: 'life.4',
        num: 4,
        groupId: 'life',
        label: {
          vi: 'Màu sắc, Tính chất & Trạng thái',
          en: 'Colors, Qualities & States',
          ja: '色・性質・状態',
        },
      },
      {
        id: 'life.5',
        num: 5,
        groupId: 'life',
        label: {
          vi: 'Du lịch, Lễ hội & Giải trí',
          en: 'Travel, Leisure & Events',
          ja: '旅行・娯楽・行事',
        },
      },
    ],
  },
  {
    id: 'nature',
    icon: 'trees',
    label: {
      vi: 'Thiên nhiên, Thời gian & Địa lý',
      en: 'Nature, Time & Geography',
      ja: '自然・時間・地理',
    },
    subGroups: [
      {
        id: 'nature.1',
        num: 1,
        groupId: 'nature',
        label: {
          vi: 'Thời gian, Mùa & Lịch',
          en: 'Time, Seasons & Calendar',
          ja: '時間・季節・暦',
        },
      },
      {
        id: 'nature.2',
        num: 2,
        groupId: 'nature',
        label: {
          vi: 'Thời tiết, Khí hậu & Nguyên tố',
          en: 'Weather, Sky & Elements',
          ja: '天気・気象・元素',
        },
      },
      {
        id: 'nature.3',
        num: 3,
        groupId: 'nature',
        label: {
          vi: 'Địa hình, Phương hướng & Địa điểm',
          en: 'Terrain, Directions & Places',
          ja: '地形・方角・場所',
        },
      },
      {
        id: 'nature.4',
        num: 4,
        groupId: 'nature',
        label: {
          vi: 'Động vật & Sinh vật biển',
          en: 'Animals & Marine Life',
          ja: '動物・魚・生き物',
        },
      },
      {
        id: 'nature.5',
        num: 5,
        groupId: 'nature',
        label: {
          vi: 'Thực vật, Cây cối & Nông nghiệp',
          en: 'Plants, Trees & Farming',
          ja: '植物・樹木・農業',
        },
      },
    ],
  },
  {
    id: 'action',
    icon: 'compass',
    label: {
      vi: 'Hành động, Di chuyển & Số lượng',
      en: 'Actions, Movement & Quantities',
      ja: '動作・移動・数量',
    },
    subGroups: [
      {
        id: 'action.1',
        num: 1,
        groupId: 'action',
        label: {
          vi: 'Số đếm, Đơn vị & Đo lường',
          en: 'Numbers, Units & Measurement',
          ja: '数字・単位・計量',
        },
      },
      {
        id: 'action.2',
        num: 2,
        groupId: 'action',
        label: {
          vi: 'Di chuyển & Giao thông',
          en: 'Movement & Transport',
          ja: '移動・交通・乗り物',
        },
      },
      {
        id: 'action.3',
        num: 3,
        groupId: 'action',
        label: {
          vi: 'Thao tác & Hành động thường ngày',
          en: 'Manual Actions & Verbs',
          ja: '動作・操作・行為',
        },
      },
      {
        id: 'action.4',
        num: 4,
        groupId: 'action',
        label: {
          vi: 'Biến đổi, Quá trình & Hiện tượng',
          en: 'Change, Process & Phenomena',
          ja: '変化・過程・現象',
        },
      },
      {
        id: 'action.5',
        num: 5,
        groupId: 'action',
        label: {
          vi: 'Quan hệ, Kết nối & Thành tựu',
          en: 'Relations, Links & Results',
          ja: '関係・連結・成果',
        },
      },
    ],
  },
];

const MEANINGS_EN: Record<string, string> = rawMeaningsEn as Record<string, string>;

// Explicit high-frequency pins so core JLPT Kanji always land in the intuitive bucket
const PINNED_KANJI: Record<string, string> = {
  一: 'action.1', 二: 'action.1', 三: 'action.1', 四: 'action.1', 五: 'action.1',
  六: 'action.1', 七: 'action.1', 八: 'action.1', 九: 'action.1', 十: 'action.1',
  百: 'action.1', 千: 'action.1', 万: 'action.1', 億: 'action.1', 兆: 'action.1',
  半: 'action.1', 数: 'action.1', 多: 'action.1', 少: 'action.1', 分: 'action.1',
  上: 'nature.3', 下: 'nature.3', 左: 'nature.3', 右: 'nature.3', 中: 'nature.3',
  外: 'nature.3', 内: 'nature.3', 前: 'nature.3', 後: 'nature.3', 東: 'nature.3',
  西: 'nature.3', 南: 'nature.3', 北: 'nature.3', 山: 'nature.3', 川: 'nature.3',
  海: 'nature.3', 地: 'nature.3', 場: 'nature.3', 所: 'nature.3', 田: 'nature.5',
  日: 'nature.1', 月: 'nature.1', 年: 'nature.1', 時: 'nature.1', 間: 'nature.1',
  今: 'nature.1', 毎: 'nature.1', 午: 'nature.1', 朝: 'nature.1', 昼: 'nature.1',
  夕: 'nature.1', 夜: 'nature.1', 春: 'nature.1', 夏: 'nature.1', 秋: 'nature.1', 冬: 'nature.1',
  天: 'nature.2', 雨: 'nature.2', 雪: 'nature.2', 風: 'nature.2', 空: 'nature.2',
  火: 'nature.2', 水: 'nature.2', 電: 'study.5', 気: 'nature.2',
  木: 'nature.5', 林: 'nature.5', 森: 'nature.5', 花: 'nature.5', 草: 'nature.5',
  魚: 'nature.4', 鳥: 'nature.4', 牛: 'nature.4', 犬: 'nature.4', 猫: 'nature.4',
  馬: 'nature.4', 虫: 'nature.4', 鮪: 'nature.4', 鮭: 'nature.4', 鯨: 'nature.4',
  食: 'life.2', 飲: 'life.2', 飯: 'life.2', 茶: 'life.2', 酒: 'life.2', 油: 'life.2', 肉: 'life.2',
  家: 'life.1', 室: 'life.1', 屋: 'life.1', 門: 'life.1', 戸: 'life.1', 店: 'work.2',
  仕: 'work.1', 事: 'work.1', 働: 'work.1', 勤: 'work.1', 職: 'work.1', 業: 'work.1',
  員: 'work.1', 労: 'work.1', 社: 'work.1', 会: 'work.4', 課: 'work.1', 部: 'work.1',
  金: 'work.2', 銀: 'work.2', 円: 'work.2', 買: 'work.2', 売: 'work.2', 商: 'work.2',
  経: 'work.2', 済: 'work.2', 払: 'work.2', 税: 'work.2', 費: 'work.2', 品: 'work.2',
  政: 'work.3', 法: 'work.3', 律: 'work.3', 権: 'work.3', 官: 'work.3', 警: 'work.3',
  国: 'work.4', 京: 'work.4', 都: 'work.4', 市: 'work.4', 町: 'work.4', 村: 'work.4', 公: 'work.4',
  工: 'work.5', 製: 'work.5', 造: 'work.5', 建: 'work.5', 機: 'work.5', 技: 'work.5', 術: 'work.5',
  人: 'people.1', 男: 'people.1', 女: 'people.1', 友: 'people.1',
  父: 'people.2', 母: 'people.2', 子: 'people.2', 兄: 'people.2', 弟: 'people.2', 姉: 'people.2', 妹: 'people.2',
  体: 'people.3', 目: 'people.3', 耳: 'people.3', 口: 'people.3', 手: 'people.3', 足: 'people.3', 頭: 'people.3',
  医: 'people.4', 病: 'people.4', 院: 'people.4', 薬: 'people.4',
  心: 'people.5', 思: 'people.5', 感: 'people.5', 情: 'people.5', 愛: 'people.5', 楽: 'people.5',
  学: 'study.1', 校: 'study.1', 教: 'study.1', 習: 'study.1', 勉: 'study.1', 試: 'study.1', 験: 'study.1',
  語: 'study.2', 文: 'study.2', 字: 'study.2', 本: 'study.2', 書: 'study.2', 読: 'study.2', 音: 'study.2',
  言: 'study.3', 話: 'study.3', 聞: 'study.3', 声: 'study.3', 問: 'study.3', 答: 'study.3',
  考: 'study.4', 知: 'study.4', 覚: 'study.4', 意: 'study.4', 計: 'study.4',
  行: 'action.2', 来: 'action.2', 帰: 'action.2', 出: 'action.2', 入: 'action.2',
  歩: 'action.2', 走: 'action.2', 車: 'action.2', 駅: 'action.2', 道: 'action.2', 通: 'action.2', 送: 'action.2',
};

const RULES: Array<[string, RegExp]> = [
  ['action.1', /\b(one|two|three|four|five|six|seven|eight|nine|ten|hundred|thousand|million|billion|trillion|zero|half|quarter|double|twice|triple|pair|couple|dozen|numeral|digit|counter for|quantity|ratio|percent|proportion|fraction|meter|inch|ounce|gram|liter|measure|gauge)\b/i],
  ['nature.4', /\b(animal|beast|creature|bird|fish|insect|bug|worm|cow|ox|bull|cattle|horse|dog|cat|sheep|goat|pig|boar|chicken|hen|rooster|duck|goose|swan|crane|crow|raven|sparrow|swallow|hawk|eagle|owl|pigeon|dove|whale|shark|tuna|salmon|carp|eel|crab|shrimp|shell|shellfish|oyster|clam|octopus|squid|frog|toad|snake|serpent|turtle|tortoise|lizard|dragon|tiger|lion|bear|wolf|fox|deer|monkey|ape|elephant|rabbit|hare|rat|mouse|bat|bee|ant|butterfly|silkworm|spider|mosquito|fly|flea|wing|feather|tail|horn|antler|hoof|paw|beak|fin|fur|hide|nest|hive|livestock|flock|herd|wild)\b/i],
  ['nature.5', /\b(plant|tree|wood|timber|lumber|forest|woods|grove|jungle|bush|shrub|grass|weed|herb|moss|fern|flower|blossom|bloom|petal|bud|leaf|leaves|foliage|branch|bough|twig|trunk|stem|stalk|root|seed|kernel|nut|bamboo|pine|cedar|cypress|oak|willow|maple|cherry|plum|peach|pear|persimmon|chestnut|apple|citrus|grape|melon|lotus|lily|chrysanthemum|rose|orchid|iris|reed|rush|straw|hay|rice field|paddy|farm|agriculture|cultivate|plow|sow|harvest|reap|crop|seedling|sprout|pollen|thorn|bark)\b/i],
  ['nature.1', /\b(time|hour|minute|day|week|month|year|era|age|epoch|century|season|spring|summer|autumn|winter|morning|dawn|noon|afternoon|evening|dusk|night|midnight|today|yesterday|tomorrow|now|calendar|almanac|date|period|term|interval|duration|moment|instant|eternal|forever|prior|ago|schedule|early|late|daily|annual)\b/i],
  ['nature.2', /\b(sky|heaven|heavens|weather|climate|rain|snow|wind|breeze|gale|storm|typhoon|hurricane|cloud|fog|mist|haze|dew|frost|hail|thunder|lightning|rainbow|sun|sunshine|moon|star|planet|comet|galaxy|atmosphere|vapor|steam|temperature|warmth|chill|freeze|ice|fire|flame|blaze|spark|smoke|ash|soot|water|wave|tide|flood|drought|earthquake|volcano|shadow|glow|shine|sparkle|cloudy|sunny)\b/i],
  ['people.2', /\b(father|mother|parent|child|son|daughter|brother|sister|husband|wife|bride|groom|marry|marriage|wedding|family|relative|ancestor|descendant|grandchild|uncle|aunt|nephew|niece|twin|surname|orphan|widow|pregnant|birth|born|nurse|foster|adopt|baby|infant|lineage|kin|housewife|lady)\b/i],
  ['people.4', /\b(doctor|medicine|drug|hospital|clinic|sick|ill|disease|fever|pain|ache|hurt|wound|injury|heal|cure|treat|therapy|health|healthy|tired|fatigue|sleep|slumber|nap|dream|poison|epidemic|plague|cancer|tumor|cough|vomit|sweat|bleed|pulse|nerve|sanity|insane|blind|deaf|dumb|cripple|paralysis|hygiene|recover|diagnose|symptom|scar|swell|itch|dizzy)\b/i],
  ['people.3', /\b(body|head|face|eye|ear|mouth|nose|hand|foot|leg|arm|finger|neck|throat|chest|breast|belly|stomach|back|waist|hip|bone|blood|flesh|skin|tooth|teeth|hair|beard|lip|tongue|cheek|chin|brow|shoulder|elbow|knee|palm|fist|claw|nail|brain|lung|liver|kidney|gut|intestine|organ|skeleton|muscle|vein|tear|saliva|urine|corpse|breath|vision|gaze|stare)\b/i],
  ['work.1', /\b(work|job|employ|office|career|duty|labor|labour|staff|colleague|boss|clerk|salary|wage|hire|retire|profession|occupation|task|service|diligen|section|department|shift|attend|business|company|firm|manager|secretary|assistant|recruit|resign|promote)\b/i],
  ['work.2', /\b(money|coin|yen|bank|silver|gold|buy|sell|trade|commerce|merchant|price|cost|pay|tax|wealth|asset|capital|debt|loan|profit|market|shop|store|goods|merchandise|currency|budget|fund|invest|fee|fare|rent|cheap|expensive|rich|poor|treasure|account|reparation|settle|economy|economic|finance|stock|bill|receipt|deposit|savings|discount|export|import)\b/i],
  ['work.3', /\b(law|legal|court|judge|crime|punish|prison|police|govern|politic|minister|ministry|empire|emperor|king|queen|duke|lord|reign|decree|command|edict|authority|constitution|vote|elect|treaty|diplomat|arrest|guilt|trial|verdict|sentence|justice|patrol|inspect|regulate|prohibit|ban|forbid|bureau|permit|license)\b/i],
  ['work.4', /\b(society|social|public|nation|country|city|town|village|prefecture|district|ward|county|province|citizen|crowd|group|party|league|union|guild|alliance|committee|council|meeting|assembly|war|battle|army|military|soldier|troop|weapon|sword|gun|fort|castle|defend|guard|peace|colony|border|territory|domain|clan|faction)\b/i],
  ['work.5', /\b(craft|industry|manufacture|factory|produce|product|build|construct|architect|engineer|machine|mechanism|engine|tool|instrument|device|equipment|material|steel|iron|copper|metal|mine|ore|forge|refine|patent|contract|promise|agreement|guarantee|certificate|approve|consent|standard|blueprint|project|skill|technique|invent)\b/i],
  ['study.1', /\b(study|learn|school|academy|college|university|class|lesson|teach|educate|instruct|train|drill|practice|exam|test|quiz|grade|score|question|answer|solution|problem|subject|course|homework|notebook|brush|pen|pencil|ink|desk|library|graduate|enroll|tuition|tutor|mentor|lecture|seminar|research|scholar|student|memorize)\b/i],
  ['study.2', /\b(word|language|letter|character|kanji|script|write|book|volume|page|chapter|paragraph|sentence|phrase|poem|poetry|verse|song|sing|music|melody|rhythm|tone|sound|paint|draw|picture|portrait|art|drama|theater|sculpture|engrave|literature|novel|story|tale|myth|fable|essay|diary|record|history|chronicle|translate|edit|publish|print|paper|scroll|calligraphy|grammar|dictionary|rhyme|chant|recite)\b/i],
  ['study.3', /\b(say|speak|talk|tell|voice|shout|cry|whisper|call|name|ask|inquire|reply|report|inform|announce|declare|proclaim|broadcast|news|newspaper|journal|press|mail|post|message|telegram|telephone|signal|notice|warn|admonish|advise|persuade|argue|debate|discuss|converse|chat|consult|negotiate|introduce|greet|salute|apologize|praise|scold|blame|accuse|sue|appeal|petition|rumor|gossip|secret|interview|visit)\b/i],
  ['study.4', /\b(think|thought|idea|concept|know|knowledge|understand|comprehend|realize|aware|remember|recall|forget|consider|ponder|reflect|reason|logic|sense|meaning|intend|purpose|aim|goal|plan|scheme|strategy|policy|decide|determine|resolve|choose|select|evaluate|estimate|guess|suppose|assume|suspect|doubt|puzzle|confuse|solve|discover|recognize|distinguish|analyze|examine|investigate|verify|prove|focus|concentrate|observe|predict|expect|foresee)\b/i],
  ['study.5', /\b(science|scientific|math|calculate|compute|formula|equation|theory|principle|thesis|hypothesis|experiment|element|atom|nuclear|energy|electric|magnet|wave|ray|optics|thermal|chemical|chemistry|physics|biology|astronomy|universe|cosmos|mid-air|philosophy|religion|buddha|buddhist|god|deity|shrine|temple|sacred|holy|divine|ghost|demon|devil|magic|ritual|ceremony|zen|sutra|doctrine|sect|dogma|academic|erudite)\b/i],
  ['life.2', /\b(eat|drink|food|meal|rice|bread|noodle|soup|meat|vegetable|fruit|tea|coffee|wine|sake|alcohol|liquor|beer|milk|salt|sugar|sweet|sour|bitter|spicy|taste|flavor|delicious|hungry|thirsty|cook|boil|bake|roast|fry|steam|brew|ferment|oil|fat|grease|flour|grain|wheat|barley|bean|soy|egg|honey|cake|candy|snack|dish|bowl|cup|plate|chopstick|spoon|pot|pan|kettle|kitchen|feast|banquet|dine|swallow|chew|bite|lick|sip|nourish)\b/i],
  ['life.1', /\b(house|home|building|room|chamber|hall|roof|ceiling|wall|floor|pillar|column|beam|door|gate|window|fence|hedge|garden|yard|courtyard|porch|veranda|stairs|storey|tower|palace|mansion|villa|cottage|hut|shed|barn|warehouse|storehouse|inn|hotel|lodge|dormitory|residence|dwell|reside|shelter|tent|bridge|canal|dam|well|tomb|grave|pagoda|pavilion|corridor|gallery|basement|attic|bathhouse|toilet|furniture|shelf|cabinet|bed|tatami)\b/i],
  ['life.3', /\b(cloth|clothes|clothing|garment|dress|robe|kimono|coat|shirt|skirt|trouser|pants|hat|cap|shoe|boot|sock|belt|sash|sleeve|collar|hem|pocket|fabric|textile|silk|cotton|wool|linen|hemp|thread|yarn|string|rope|cord|net|lace|weave|spin|sew|stitch|dye|launder|bag|sack|box|case|chest|basket|can|tin|bottle|jar|vase|umbrella|mirror|comb|key|lock|needle|pin|scissors|knife|blade|lamp|lantern|candle|clock|watch|bell|drum|fan|flag|seal|stamp|ticket|card|tag|utensil|vessel|ware|pottery|porcelain|glass|jewel|gem|jade|pearl|ring|crown|ornament)\b/i],
  ['life.5', /\b(travel|trip|journey|tour|sightsee|play|game|sport|amuse|entertain|hobby|leisure|rest|relax|holiday|vacation|festival|celebrate|congratulate|fun|enjoy|laugh|smile|joke|dance|skate|camp|hunt|gamble|bet|victory|defeat|compete|contest|match|prize|award|trophy|medal|photo|photograph|film|movie|cinema|park|zoo|bath|soak|hot spring|spa|tobacco)\b/i],
  ['people.5', /\b(heart|mind|soul|spirit|feel|feeling|emotion|love|affection|hate|anger|angry|rage|joy|happy|glad|sad|sorrow|grief|fear|afraid|dread|terror|shame|embarrass|regret|envy|jealous|desire|wish|hope|ambition|courage|brave|kind|gentle|cruel|evil|virtue|moral|ethic|sincere|honest|loyal|faithful|humble|proud|arrogant|selfish|pity|sympathy|respect|revere|worship|pray|grateful|thank|forgive|endure|patient|worry|anxious|calm|peaceful|lonely|bored|busy|delight|passion|zeal|cherish|yearn|longing|grieve|mourn|condolence)\b/i],
  ['people.1', /\b(person|man|male|woman|female|human|friend|companion|guest|visitor|host|stranger|neighbor|enemy|foe|rival|hero|sage|saint|genius|master|teacher|pupil|disciple|elder|youth|young|adult|boy|girl|gentleman|knight|warrior|samurai|monk|priest|nun|slave|servant|maid|thief|robber|beggar|actor|artisan|he|she|self|oneself|other|fellow|individual|partner)\b/i],
  ['nature.3', /\b(earth|ground|land|soil|dirt|mud|clay|sand|gravel|stone|rock|boulder|cliff|crag|mountain|mount|peak|summit|ridge|hill|mound|slope|valley|gorge|ravine|cave|cavern|river|stream|brook|creek|waterfall|cascade|pond|lake|marsh|swamp|bog|sea|ocean|bay|gulf|harbor|port|coast|shore|beach|bank|island|isle|cape|peninsula|continent|plain|prairie|meadow|wilderness|desert|dune|oasis|direction|east|west|south|north|above|below|left|right|center|middle|inside|inner|outside|outer|front|behind|beside|side|near|close|far|distant|place|location|spot|site|area|region|zone|boundary|edge|corner|vicinity|horizon|scenery|landscape)\b/i],
  ['action.2', /\b(go|come|return|leave|depart|exit|enter|arrive|reach|walk|step|stride|stroll|march|run|dash|sprint|rush|hurry|jump|leap|hop|fly|soar|swim|dive|float|drift|sail|row|ride|drive|steer|cross|pass|traverse|climb|ascend|descend|fall|drop|sink|slide|slip|crawl|creep|follow|chase|pursue|flee|escape|avoid|dodge|wander|roam|stray|revolve|rotate|approach|advance|retreat|withdraw|escort|send|deliver|transport|carry|convey|move|shift|transfer|migrate|traffic|road|way|path|street|avenue|highway|lane|alley|route|track|rail|station|car|vehicle|carriage|cart|wagon|wheel|ship|boat|vessel|plane|aircraft|voyage|commute)\b/i],
  ['action.3', /\b(do|make|create|open|close|shut|push|press|pull|draw|drag|haul|lift|raise|hoist|hold|grasp|grip|seize|catch|grab|take|get|fetch|bring|give|hand|offer|present|receive|accept|pick|pluck|gather|collect|pile|stack|heap|put|place|set|lay|hang|suspend|lean|prop|support|throw|cast|toss|fling|hurl|shoot|hit|strike|beat|knock|tap|pat|slap|kick|trample|cut|slice|chop|carve|saw|split|tear|rip|break|smash|crush|grind|pound|rub|polish|wipe|sweep|clean|wash|rinse|pour|sprinkle|scatter|spread|wrap|pack|tie|bind|fasten|untie|loosen|fold|bend|twist|turn|spin|shake|swing|wave|point|touch|stroke|scratch|dig|bury|insert|plug|stick|pierce|stab|prick|cover|hide|uncover|expose|use|utilize|operate|handle|manipulate|fix|repair|mend|arrange|sort|discard|abandon|save|rescue|protect|help|assist|aid|stand|sit|kneel|lie|squat|bow|nod|rise|wake)\b/i],
  ['life.4', /\b(white|black|red|blue|green|yellow|purple|violet|brown|gray|grey|crimson|scarlet|vermilion|indigo|azure|color|colour|hue|shade|tint|bright|dark|dim|pale|vivid|clear|pure|clean|dirty|filthy|muddy|turbid|new|old|ancient|modern|fresh|stale|big|large|huge|giant|small|little|tiny|long|short|tall|high|low|wide|broad|narrow|thick|thin|slim|heavy|hard|soft|stiff|flexible|sharp|dull|blunt|smooth|rough|flat|even|steep|deep|shallow|strong|weak|fast|quick|slow|easy|difficult|simple|complex|true|false|real|fake|wrong|correct|good|bad|fine|beautiful|pretty|ugly|neat|tidy|strange|odd|rare|common|ordinary|special|particular|same|equal|similar|different|uncommon|whole|full|empty|hollow|solid|dense|sparse|loose|tight|dry|wet|damp|moist|warm|hot|cold|cool|raw|ripe|rotten|fragrant|stink|smell|loud|quiet|silent|noisy)\b/i],
  ['action.4', /\b(change|transform|alter|vary|convert|turn into|become|grow|develop|evolve|mature|increase|multiply|add|expand|enlarge|extend|stretch|lengthen|decrease|reduce|shrink|contract|shorten|diminish|fade|vanish|disappear|appear|emerge|arise|occur|happen|begin|start|commence|continue|last|persist|cease|stop|halt|pause|end|finish|complete|conclude|expire|die|perish|decay|rot|wither|melt|thaw|dissolve|congeal|solidify|evaporate|burn|ignite|extinguish|explode|burst|crack|collapse|crumble|ruin|destroy|wreck|damage|spoil|leak|overflow|spill|drip|flow|gush|bloat|fluctuate|vibrate|tremble|echo|resound|flash|flicker|ripen)\b/i],
  ['action.5', /\b(relate|relation|connect|link|join|unite|combine|merge|mix|blend|mingle|associate|fit|suit|agree|accord|harmonize|cooperate|collaborate|share|together|mutual|reciprocal|compare|contrast|oppose|resist|conflict|clash|contradict|differ|separate|divide|part|isolate|independent|depend|rely|trust|entrust|substitute|replace|exchange|swap|alternate|achieve|accomplish|succeed|attainment|result|effect|consequence|outcome|merit|credit|gain|obtain|acquire|earn|win|lose|forfeit|benefit|advantage|harm|disadvantage|cause|reason|origin|source|basis|foundation|core|essence|main|chief|principal|secondary|auxiliary|limit|bound|extreme|utmost|perfect|deficient|insufficient|surplus|exist|possess|belong|contain|include|consist|comprise|involve|serve|function|influence|affect|rectify|overcome)\b/i],
];

const FALLBACK_BY_RAW: Record<string, string> = {
  'Xã hội & Kinh tế': 'work.2',
  'Xã hội & Công việc': 'work.1',
  'Công việc & Học tập': 'work.1',
  'Công việc & Học thuật': 'work.1',
  'Đời sống & Công việc': 'work.1',
  'Công việc & Giao tiếp': 'work.1',
  'Công việc & Xã hội': 'work.1',
  'Học thuật & Công việc': 'work.1',
  'Công việc & Tư duy': 'work.1',
  'Công việc & Hành động': 'work.1',
  'Kinh tế & Học thuật': 'work.2',
  'Biến đổi & Kinh tế': 'work.2',
  'Pháp lý & Xã hội': 'work.3',
  'Pháp lý & Tư duy': 'work.3',
  'Pháp lý & Giao tiếp': 'work.3',
  'Pháp lý & Học thuật': 'work.3',
  'Xã hội & Môi trường': 'work.4',
  'Giao tiếp & Xã hội': 'work.4',
  'Xã hội & Sức khỏe': 'work.4',
  'Xã hội & Khoa học': 'work.4',
  'Xã hội & Học thuật': 'work.4',
  'Đời sống & Xã hội': 'work.4',
  'Phương hướng & Xã hội': 'work.4',
  'Gia đình & Con người': 'people.2',
  'Cơ thể & Con người': 'people.3',
  'Sức khỏe': 'people.4',
  'Con người & Sức khỏe': 'people.1',
  'Con người': 'people.1',
  'Tư duy & Cảm xúc': 'people.5',
  'Tư duy & Đạo đức': 'people.5',
  'Học tập': 'study.1',
  'Học tập & Giao tiếp': 'study.1',
  'Học thuật & Văn chương': 'study.2',
  'Văn chương & Chuyên sâu': 'study.2',
  'Giao tiếp': 'study.3',
  'Tư duy & Giao tiếp': 'study.3',
  'Học thuật & Giao tiếp': 'study.3',
  'Học thuật & Báo chí': 'study.3',
  'Tư duy & Đời sống': 'study.4',
  'Tư duy & Hành động': 'study.4',
  'Tư duy & Học thuật': 'study.4',
  'Tư duy & Xã hội': 'study.4',
  'Học thuật & Nâng cao': 'study.5',
  'Học thuật & Chuyên sâu': 'study.5',
  'Đời sống': 'life.1',
  'Đời sống & Tổng hợp': 'life.4',
  'Thời gian & Mùa': 'nature.1',
  'Thiên nhiên & Thời gian': 'nature.1',
  'Thời gian & Hành động': 'nature.1',
  'Thiên nhiên & Sinh vật': 'nature.3',
  'Số đếm & Cơ bản': 'action.1',
  'Hành động & Di chuyển': 'action.2',
  'Hành động': 'action.3',
  'Biến đổi & Hiện tượng': 'action.4',
  'Biến đổi & Học thuật': 'action.4',
  'Hành động & Thành tựu': 'action.5',
};

function classifyKanji(k: KanjiItem): { groupId: TopicGroupId; subId: string } {
  const pinned = PINNED_KANJI[k.id];
  if (pinned) {
    return { groupId: pinned.split('.')[0] as TopicGroupId, subId: pinned };
  }
  const en = MEANINGS_EN[k.id] || '';
  for (const [subId, re] of RULES) {
    if (re.test(en)) {
      return { groupId: subId.split('.')[0] as TopicGroupId, subId };
    }
  }
  const fallback = FALLBACK_BY_RAW[k.topic] || 'study.5';
  return { groupId: fallback.split('.')[0] as TopicGroupId, subId: fallback };
}

export const KANJI_TOPIC_MAP: Record<string, { groupId: TopicGroupId; subId: string }> =
  Object.fromEntries(ALL_KANJI.map((k) => [k.id, classifyKanji(k)]));

export function getKanjiTopicInfo(kanjiId: string): { groupId: TopicGroupId; subId: string } {
  return KANJI_TOPIC_MAP[kanjiId] || { groupId: 'study', subId: 'study.5' };
}

/**
 * Filter values:
 * - 'ALL'
 * - 'group:<groupId>' (e.g. 'group:work')
 * - 'sub:<subId>' (e.g. 'sub:work.1')
 */
export function matchesTopicFilter(kanjiId: string, filterValue: string): boolean {
  if (!filterValue || filterValue === 'ALL') return true;
  const info = getKanjiTopicInfo(kanjiId);
  if (filterValue.startsWith('group:')) {
    return info.groupId === filterValue.slice(6);
  }
  if (filterValue.startsWith('sub:')) {
    return info.subId === filterValue.slice(4);
  }
  return true;
}

export function getTopicFilterDisplayLabel(filterValue: string, lang: AppLanguage): string | null {
  if (!filterValue || filterValue === 'ALL') return null;
  if (filterValue.startsWith('group:')) {
    const gid = filterValue.slice(6);
    const grp = TOPIC_TAXONOMY.find((g) => g.id === gid);
    return grp ? grp.label[lang] : null;
  }
  if (filterValue.startsWith('sub:')) {
    const sid = filterValue.slice(4);
    for (const grp of TOPIC_TAXONOMY) {
      const sub = grp.subGroups.find((s) => s.id === sid);
      if (sub) return `${sub.num}. ${sub.label[lang]}`;
    }
  }
  return null;
}
