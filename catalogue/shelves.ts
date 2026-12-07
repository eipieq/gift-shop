// What APOLLO shelves, and why.
//
// APOLLO is a holiday gift shop, not a chart. Everything here is picked by hand
// to be a good present: loved by a lot of people, kind to unwrap, and easy to
// say "I thought of you" with. No hustle books, no filler from the charts.
//
// Each aisle has the same four shelves, so you always know where you are:
//   1. The season   - the ones people come back to every December
//   2. New this year - the best of 2026, from this year's prizes and critics' lists
//   3. Never miss   - the safest great gift in each aisle, for almost anyone
//   4. A fourth shelf for a particular person (small people, winter evenings, family night)
//
// Every title carries a shelf-talker: the handwritten card a bookseller tucks
// under a book to tell you who it's for. Keep them short, warm and true.
//
// Edit this file, then run `npm run shelve` to fetch covers and links into
// src/data/catalogue.json.

export type Aisle = "books" | "music" | "films";

export type SourceItem = {
  t: string; // title as we print it
  c: string; // author, artist or director
  y: number; // year
  n: string; // shelf-talker note
  q?: string; // extra search words, when the title alone finds the wrong thing
  id?: string; // Apple id, when search can't find it
};

export type SourceShelf = {
  id: string;
  aisle: Aisle;
  title: string;
  blurb: string;
  items: SourceItem[];
};

export const SHELVES: SourceShelf[] = [
  // ---------------------------------------------------------------- BOOKS
  {
    id: "books-season",
    aisle: "books",
    title: "Christmas reading",
    blurb: "Books set in December, for reading by the tree.",
    items: [
      { t: "A Christmas Carol", c: "Charles Dickens", y: 1843, n: "The first great Christmas story and still the best. Short enough to read aloud on Christmas Eve.", q: "penguin classics" },
      { t: "Small Things Like These", c: "Claire Keegan", y: 2021, n: "A coal merchant's Christmas in 1985 Ireland. Barely a hundred pages, read in an evening, kept for years." },
      { t: "Little Women", c: "Louisa May Alcott", y: 1868, n: "It opens on Christmas morning with four sisters and no presents. For anyone who has a sister.", q: "penguin classics" },
      { t: "Letters from Father Christmas", c: "J. R. R. Tolkien", y: 1976, n: "The illustrated letters Tolkien sent his children every December, from the North Pole." },
      { t: "The Dark Is Rising", c: "Susan Cooper", y: 1973, n: "Begins on Midwinter's Eve and ends on Twelfth Night. Plenty of grown-ups reread it every winter." },
      { t: "Hercule Poirot's Christmas", c: "Agatha Christie", y: 1938, n: "A family Christmas, a locked room, and Poirot staying nearby. Boxing Day reading for mystery lovers." },
      { t: "Christmas Days", c: "Jeanette Winterson", y: 2016, n: "Twelve stories and twelve recipes, one for each day of Christmas. Read one, cook one." },
      { t: "Winter Solstice", c: "Rosamunde Pilcher", y: 2000, n: "Five strangers end up spending Christmas in a house in Scotland. The coziest book we stock." },
    ],
  },
  {
    id: "books-new",
    aisle: "books",
    title: "New this year",
    blurb: "The best books of 2026, from this year's prizes and critics' lists.",
    items: [
      { t: "The End of Everything", c: "M. John Harrison", y: 2026, n: "Won this year's Booker Prize, by a unanimous jury. For the reader who likes their novels strange." },
      { t: "Exit Party", c: "Emily St. John Mandel", y: 2026, n: "The new one from the author of Station Eleven. For the friend who reads everything first." },
      { t: "The Disappearers", c: "Marlon James", y: 2026, n: "On the New York Times' ten best books of the year, and NPR's. A big, bold winter read." },
      { t: "Cool Machine", c: "Colson Whitehead", y: 2026, n: "One of the New York Times' ten best books of 2026, from a two-time Pulitzer winner." },
      { t: "Kin", c: "Tayari Jones", y: 2026, n: "The new novel from the author of An American Marriage, and a New York Times best book of the year." },
      { t: "Yesteryear", c: "Caro Claire Burke", y: 2026, n: "On NPR's best novels of the year and plenty of other lists. Give it before everyone else does." },
      { t: "Whistler", c: "Ann Patchett", y: 2026, n: "A new Ann Patchett is always a safe and lovely present. This year's is no exception." },
      { t: "London Falling", c: "Patrick Radden Keefe", y: 2026, n: "Nonfiction that reads like a thriller, from the author of Say Nothing and Empire of Pain." },
      { t: "The Traveler", c: "Andrea Wulf", y: 2026, n: "One of the Times' five best nonfiction books of the year. For the curious and the well-travelled." },
    ],
  },
  {
    id: "books-classics",
    aisle: "books",
    title: "Never miss",
    blurb: "Modern favourites that almost anyone is glad to unwrap.",
    items: [
      { t: "Tomorrow, and Tomorrow, and Tomorrow", c: "Gabrielle Zevin", y: 2022, n: "Thirty years of friendship between two people who make video games. For your oldest friend." },
      { t: "Project Hail Mary", c: "Andy Weir", y: 2021, n: "A teacher wakes up alone on a spaceship. Funny and huge-hearted, and now a film too." },
      { t: "A Gentleman in Moscow", c: "Amor Towles", y: 2016, n: "A count sentenced to life inside a grand hotel. Charming from first page to last." },
      { t: "Piranesi", c: "Susanna Clarke", y: 2020, n: "A man lives in an endless house of statues and tides. Short, strange and unforgettable." },
      { t: "The Night Circus", c: "Erin Morgenstern", y: 2011, n: "A black-and-white circus that opens only at night. Best read in winter with the lamps on." },
      { t: "Pachinko", c: "Min Jin Lee", y: 2017, n: "Four generations of a Korean family in Japan. For the one who loves a long saga." },
      { t: "Circe", c: "Madeline Miller", y: 2018, n: "The witch from the Odyssey tells her own story. A gift that gets passed around the family." },
      { t: "Anxious People", c: "Fredrik Backman", y: 2020, n: "A failed bank robbery becomes a hostage drama at a flat viewing, just before New Year. Warm and very kind." },
      { t: "Educated", c: "Tara Westover", y: 2018, n: "A memoir of growing up off the grid and teaching yourself into Cambridge. Impossible to put down." },
      { t: "Salt, Fat, Acid, Heat", c: "Samin Nosrat", y: 2017, n: "For the cook in your life, or the one who'd like to be. It teaches you how, not just what." },
    ],
  },
  {
    id: "books-kids",
    aisle: "books",
    title: "For small people",
    blurb: "Picture books and first novels to read together.",
    items: [
      { t: "The Polar Express", c: "Chris Van Allsburg", y: 1985, n: "A train to the North Pole on Christmas Eve. The bell rings for those who believe." },
      { t: "How the Grinch Stole Christmas!", c: "Dr. Seuss", y: 1957, n: "Every Who down in Whoville liked Christmas a lot. Made for reading aloud in silly voices." },
      { t: "A Bear Called Paddington", c: "Michael Bond", y: 1958, n: "The bear from darkest Peru turns up at Paddington station with a label round his neck. Read it before the films." },
      { t: "The Boy, the Mole, the Fox and the Horse", c: "Charlie Mackesy", y: 2019, n: "Ink drawings and small kind sentences. For children, and for grown-ups having a hard year." },
      { t: "The Wild Robot", c: "Peter Brown", y: 2016, n: "A robot washes up on a wild island and learns to live there. A first chapter book to love." },
      { t: "Matilda", c: "Roald Dahl", y: 1988, n: "For the small reader who's always got a book open. She'll see herself in it." },
      { t: "Wonder", c: "R. J. Palacio", y: 2012, n: "A boy starts school for the first time at ten. For nine-to-twelves and the grown-ups who read with them." },
      { t: "The Lion, the Witch and the Wardrobe", c: "C. S. Lewis", y: 1950, n: "Always winter and never Christmas, until four children open a wardrobe. Read it in December." },
    ],
  },

  // ---------------------------------------------------------------- MUSIC
  {
    id: "music-season",
    aisle: "music",
    title: "Christmas records",
    blurb: "The ones that go on the turntable every December.",
    items: [
      { t: "A Charlie Brown Christmas", c: "Vince Guaraldi Trio", y: 1965, n: "Put it on Christmas morning and nobody will ask you to turn it off all day." },
      { t: "Ella Wishes You a Swinging Christmas", c: "Ella Fitzgerald", y: 1960, n: "Big band, sleigh bells and the greatest voice there was. Wrap it for a grandparent." },
      { t: "Merry Christmas", c: "Mariah Carey", y: 1994, n: "Yes, that song. The rest of the record is just as good, which people forget." },
      { t: "The Christmas Song", c: "Nat King Cole", y: 1962, n: "Chestnuts roasting on an open fire, sung the way it was meant to be." },
      { t: "Christmas", c: "Michael Bublé", y: 2011, n: "The modern Christmas crooner record. A crowd-pleaser for every kitchen." },
      { t: "A Holly Dolly Christmas", c: "Dolly Parton", y: 2020, n: "Dolly and friends, all tinsel and twang. For anyone who needs cheering up." },
      { t: "A Very She & Him Christmas", c: "She & Him", y: 2011, n: "Quiet, warm covers of the classics. For a slow Christmas Eve." },
      { t: "Songs for Christmas", c: "Sufjan Stevens", y: 2006, n: "Five EPs of carols and oddities, homemade and lovely. For the indie friend." },
    ],
  },
  {
    id: "music-new",
    aisle: "music",
    title: "New this year",
    blurb: "The best albums of 2026, from critics' year-end lists.",
    items: [
      { t: "Lost Weekend", c: "Phoebe Bridgers", y: 2026, n: "Top of Uncut's year and near the top of everyone else's. The album of 2026 for a lot of people." },
      { t: "you seem pretty sad for a girl so in love", c: "Olivia Rodrigo", y: 2026, n: "Rolling Stone's album of the year. For the teenager, and the one who used to be." },
      { t: "The Great Divide", c: "Noah Kahan", y: 2026, n: "The follow-up to Stick Season. Big singalong folk for the friend who drives with the windows down." },
      { t: "Ride Lonesome", c: "Beck", y: 2026, n: "Mojo's album of the year. For the friend who has followed Beck since the nineties." },
      { t: "Train on the Island", c: "Aldous Harding", y: 2026, n: "On Uncut and Mojo's top three. Strange, tender songs from New Zealand." },
      { t: "Inferno", c: "Boards of Canada", y: 2026, n: "Their first album in thirteen years. For the friend who's been waiting since 2013." },
      { t: "The Life of a Showgirl", c: "Taylor Swift", y: 2025, n: "The biggest album of the past year. For the Swiftie in the family, who may want a second copy." },
      { t: "The Art of Loving", c: "Olivia Dean", y: 2025, n: "Warm, grown-up soul that soundtracked the year. For someone you'd dance with in the kitchen." },
    ],
  },
  {
    id: "music-classics",
    aisle: "music",
    title: "Never miss",
    blurb: "Records everyone should own on something.",
    items: [
      { t: "Rumours", c: "Fleetwood Mac", y: 1977, n: "Every song a single. The safest great record to give anyone at all." },
      { t: "Kind of Blue", c: "Miles Davis", y: 1959, n: "The jazz record for people who don't own a jazz record yet." },
      { t: "Blue", c: "Joni Mitchell", y: 1971, n: "Ten songs about love and leaving. For someone you want to hear you." },
      { t: "Abbey Road", c: "The Beatles", y: 1969, n: "Here Comes the Sun, Something, and the medley on side two. A family heirloom." },
      { t: "Back to Black", c: "Amy Winehouse", y: 2006, n: "Sixties soul with a broken heart. Sounds better every year." },
      { t: "Songs in the Key of Life", c: "Stevie Wonder", y: 1976, n: "Joy across a double album. Put it on when the family arrives." },
      { t: "Graceland", c: "Paul Simon", y: 1986, n: "For the parent who played it in the car, and the kid who now loves it too." },
      { t: "Tapestry", c: "Carole King", y: 1971, n: "You've Got a Friend is on it, which says all you need to on a gift tag." },
    ],
  },
  {
    id: "music-winter",
    aisle: "music",
    title: "Winter evenings",
    blurb: "Quiet records for dark afternoons and snow outside.",
    items: [
      { t: "Ágætis byrjun", c: "Sigur Rós", y: 1999, n: "Icelandic, glacial and enormous. Put it on when the first snow falls." },
      { t: "Waltz for Debby", c: "Bill Evans Trio", y: 1962, n: "Piano trio, recorded live in a small club. Low lamps and a glass of something." },
      { t: "Come Away with Me", c: "Norah Jones", y: 2002, n: "Sunday-morning music for the whole of winter. Nobody has ever been sad to get it." },
      { t: "Pink Moon", c: "Nick Drake", y: 1972, n: "Mostly a voice and a guitar, twenty-eight minutes long. For the quiet friend." },
      { t: "folklore", c: "Taylor Swift", y: 2020, n: "The cardigan album. Swifties have it already; give it to the person who thinks they don't like her." },
      { t: "The Köln Concert", c: "Keith Jarrett", y: 1975, n: "One man, an out-of-tune piano and an hour of improvising. Best solo piano record there is." },
      { t: "Bewitched", c: "Laufey", y: 2023, n: "Old-fashioned jazz songs from a young Icelandic singer. Perfect for snowy windows." },
      { t: "Chet Baker Sings", c: "Chet Baker", y: 1954, n: "My Funny Valentine, sung soft as a whisper. For a winter romance." },
    ],
  },

  // ---------------------------------------------------------------- FILMS
  {
    id: "films-season",
    aisle: "films",
    title: "Christmas films",
    blurb: "One a night from the first of December.",
    items: [
      { t: "It's a Wonderful Life", c: "Frank Capra", y: 1946, n: "The one that makes everybody cry on Christmas Eve, in a good way." },
      { t: "Home Alone", c: "Chris Columbus", y: 1990, n: "Paint cans, a tarantula and a very clever eight-year-old. A family film night that never fails." },
      { t: "Elf", c: "Jon Favreau", y: 2003, n: "Will Ferrell in yellow tights, looking for his dad in New York. For the whole family." },
      { t: "The Muppet Christmas Carol", c: "Brian Henson", y: 1992, n: "Michael Caine plays Scrooge dead straight, opposite a frog. The best Christmas Carol on film." },
      { t: "Love Actually", c: "Richard Curtis", y: 2003, n: "A tangle of love stories in the five weeks before Christmas. For your favourite romantic." },
      { t: "Die Hard", c: "John McTiernan", y: 1988, n: "It's set at an office Christmas party, so yes, it counts." },
      { t: "The Holiday", c: "Nancy Meyers", y: 2006, n: "Two women swap houses for Christmas, one in LA, one in a snowy English cottage." },
      { t: "The Holdovers", c: "Alexander Payne", y: 2023, n: "A grumpy teacher stuck at boarding school over Christmas 1970. A new classic." },
      { t: "Carol", c: "Todd Haynes", y: 2015, n: "A love story that starts at a department store toy counter in December 1952." },
      { t: "Arthur Christmas", c: "Sarah Smith", y: 2011, n: "Santa's clumsy younger son has one night to deliver a missed present. Funny and kind." },
    ],
  },
  {
    id: "films-new",
    aisle: "films",
    title: "New this year",
    blurb: "The 2026 films you can watch at home now.",
    items: [
      { t: "Project Hail Mary", c: "Phil Lord & Christopher Miller", y: 2026, n: "The National Board of Review's film of the year. Ryan Gosling, a spaceship and a very good friend." },
      { t: "You Can See Everything", c: "Nathan Fielder & Lance Oppenheim", y: 2026, n: "New York critics named it the best film of 2026. For the friend who loves something odd." },
      { t: "The Odyssey", c: "Christopher Nolan", y: 2026, n: "Nolan's Odyssey, shot for the biggest screen there is. Turn the lights off and the sound up." },
      { t: "Coyote vs. Acme", c: "Dave Green", y: 2026, n: "Wile E. Coyote finally sues Acme. A family comedy for anyone raised on Looney Tunes." },
      { t: "The History of Concrete", c: "John Wilson", y: 2026, n: "From the maker of How To with John Wilson. For the friend who notices everything." },
      { t: "Spider-Man: Brand New Day", c: "Destin Daniel Cretton", y: 2026, n: "The new Spider-Man. For the Marvel fan in the family, who has already seen it twice." },
    ],
  },
  {
    id: "films-classics",
    aisle: "films",
    title: "Never miss",
    blurb: "Films almost everyone loves, to watch again and again.",
    items: [
      { t: "Paddington 2", c: "Paul King", y: 2017, n: "Probably the kindest film ever made. Works on everyone from four to ninety-four." },
      { t: "The Grand Budapest Hotel", c: "Wes Anderson", y: 2014, n: "A concierge, a stolen painting and a pink hotel in the snow. Pure delight." },
      { t: "Amélie", c: "Jean-Pierre Jeunet", y: 2001, n: "A shy Parisian waitress secretly fixes strangers' lives. For the hopeless romantic." },
      { t: "When Harry Met Sally...", c: "Rob Reiner", y: 1989, n: "Twelve years of friendship, ending on New Year's Eve. Watch it between Christmas and the 31st." },
      { t: "Back to the Future", c: "Robert Zemeckis", y: 1985, n: "The perfect film to watch with your dad, and then with your kids." },
      { t: "The Princess Bride", c: "Rob Reiner", y: 1987, n: "Fencing, fighting, true love and miracles. As you wish." },
      { t: "Everything Everywhere All at Once", c: "Daniel Kwan & Daniel Scheinert", y: 2022, n: "A laundromat owner saves the multiverse. For your mum, honestly." },
      { t: "Little Women", c: "Greta Gerwig", y: 2019, n: "Christmas at the March house, beautifully done. Pair it with the book." },
    ],
  },
  {
    id: "films-family",
    aisle: "films",
    title: "Family night",
    blurb: "Films to watch together on the sofa, every age at once.",
    items: [
      { t: "Paddington", c: "Paul King", y: 2014, n: "A bear from darkest Peru arrives in London with a label round his neck. Start here." },
      { t: "The Polar Express", c: "Robert Zemeckis", y: 2004, n: "The picture book as a film, all snow and steam. Watch it in pyjamas with hot chocolate." },
      { t: "WALL•E", c: "Andrew Stanton", y: 2008, n: "A lonely robot tidying up an empty Earth falls in love. Hardly a word spoken, all heart." },
      { t: "Up", c: "Pete Docter", y: 2009, n: "A house, a lot of balloons and the saddest, happiest ten minutes in animation." },
      { t: "The Wild Robot", c: "Chris Sanders", y: 2024, n: "A robot raises a gosling on a wild island. Bring tissues for the grown-ups." },
      { t: "Fantastic Mr. Fox", c: "Wes Anderson", y: 2009, n: "Roald Dahl in stop-motion and corduroy. Funny for children, funnier for parents." },
      { t: "Coco", c: "Lee Unkrich", y: 2017, n: "A boy, a guitar and a family he's never met. Everyone cries at the end, it's fine." },
      { t: "The Iron Giant", c: "Brad Bird", y: 1999, n: "A boy befriends a giant robot from space. A small classic that grown-ups love too." },
    ],
  },
];
