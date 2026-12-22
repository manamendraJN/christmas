/**
 * Every word on the page lives here, so you can change the message
 * without touching any design code.
 */
const name = 'Shenuka';
/** the Sinhala word shown after her name */
const nickname = 'නංගි';
/** her name as the page calls her (a no-break space keeps the two words together) */
const callName = `${name}\u00A0${nickname}`;

export const gift = {
  name,
  nickname,
  callName,
  from: 'Navodya',
  year: 2026,
  /** the small glowing label beside the seal and the star */
  tap: 'tap here',

  meta: {
    title: `A little Christmas gift for ${callName}`,
    description: 'A small Christmas surprise, made with care.',
    shareTitle: 'A little Christmas gift for you',
    shareDescription: 'Open it when you have a quiet moment.',
  },

  giftScreen: {
    kicker: 'A little Christmas gift',
    forWord: 'for',
    button: 'Open your gift',
    hint: 'Best with sound on',
  },

  hero: {
    line1: 'Merry Christmas,',
    name: callName,
    sub: 'Wishing you a Christmas full of light.',
    cue: 'Your letter is waiting below',
    photoAlt: 'Shenuka smiling in a burgundy dress beside a decorated Christmas tree',
  },

  letter: {
    title: 'A letter for you',
    hint: 'Tap the seal to open it.',
    sealLabel: 'Open the letter',
    greeting: `Dear ${callName},`,
    paragraphs: [
      'Christmas is a time for warm lights, quiet moments and kind wishes, so this year I wanted to send you a few of mine.',
      'I hope this Christmas fills your heart with happiness, the kind that stays long after the lights come down. I hope the new year keeps you healthy and strong, that your hard work leads you to every success you are dreaming of, and that wherever life takes you, your heart always finds peace.',
      'You deserve every good thing this season can bring.',
    ],
    closing: 'With warm wishes,',
    signature: 'Navodya',
  },

  wishes: {
    title: 'Four wishes for your year',
    hint: 'Tap each ornament to open a wish.',
    waiting: 'Choose an ornament.',
    done: 'All four wishes are yours.',
    photoAlt: 'Shenuka smiling up at a Christmas tree as she decorates it',
    items: [
      {
        key: 'happiness',
        name: 'Happiness',
        text: 'May your days be full of small, bright moments that make you smile.',
        tone: 'burgundy',
      },
      {
        key: 'health',
        name: 'Good health',
        text: 'May you stay healthy, strong and full of energy all year long.',
        tone: 'gold',
      },
      {
        key: 'success',
        name: 'Success',
        text: 'May every step you take bring you closer to your dreams.',
        tone: 'pine',
      },
      {
        key: 'peace',
        name: 'Peace',
        text: 'May your heart always feel calm, light and at peace.',
        tone: 'pearl',
      },
    ],
  },

  finale: {
    title: 'One last light',
    hint: 'Tap the star to light the tree.',
    starLabel: 'Light the star',
    greeting: 'Merry Christmas,',
    name: callName,
    blessing: 'May God bless you with peace and joy, this Christmas and always.',
    from: 'From Navodya · Christmas 2026',
    replay: 'Watch again',
  },

  /** the hidden poem at the very end: seen through moving water until she taps it */
  poem: {
    label: 'Reveal the hidden poem',
    lines: [
      'අඳුරේ තනිවී රෑ යාමේ නුඹේ රුව මා හද මැවුණා...',
      'මේ කතාවේ වරද කාගේද සිත මගෙන් නිතර ඇසුවා...',
      'යළි නොඑනා තරුවක් විලස නුඹ මා හදේ දිලුණා...',
      'මැකිය නොහැකි මතකයන් සිහිවී දෙනෙතින් කඳුළක් වැටුණා..',
    ],
  },

  controls: {
    sound: 'Background music',
    pause: 'Pause the snow and lights',
  },
} as const;

export type Gift = typeof gift;
