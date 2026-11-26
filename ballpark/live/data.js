/* Ballpark shared data: avatars, categories, question bank (copied from v1; append-only). */
const AV = [
  {e:'🦊',n:'Fox',c:'#FF8A3D'}, {e:'🐸',n:'Frog',c:'#3DDC84'}, {e:'🦄',n:'Unicorn',c:'#B98CFF'},
  {e:'🐙',n:'Octopus',c:'#FF5A76'}, {e:'🐳',n:'Whale',c:'#4DA3FF'}, {e:'🐝',n:'Bee',c:'#FFC93C'},
  {e:'🦖',n:'Dino',c:'#2DD4BF'}, {e:'🐧',n:'Penguin',c:'#94A3B8'}, {e:'🦁',n:'Lion',c:'#F59E0B'},
  {e:'🦩',n:'Flamingo',c:'#F472B6'}, {e:'🐢',n:'Turtle',c:'#A3E635'}, {e:'🦉',n:'Owl',c:'#C08457'},
  {e:'🐼',n:'Panda',c:'#E2E8F0'}, {e:'🐞',n:'Ladybug',c:'#EF4444'}, {e:'🦈',n:'Shark',c:'#6366F1'}
];

const CATS = {
  animals:   {e:'🐾',n:'Animals',c:'#34D399'},
  body:      {e:'🫀',n:'Human Body',c:'#FB7185'},
  space:     {e:'🪐',n:'Space',c:'#A78BFA'},
  science:   {e:'🔬',n:'Science & Tech',c:'#22D3EE'},
  earth:     {e:'🌎',n:'Places & Nature',c:'#2DD4BF'},
  history:   {e:'🏛️',n:'History',c:'#F472B6'},
  popculture:{e:'⭐',n:'Pop Culture',c:'#F9A8D4'},
  movies:    {e:'🎬',n:'Movies & TV',c:'#F87171'},
  music:     {e:'🎵',n:'Music',c:'#C084FC'},
  games:     {e:'🎮',n:'Video Games & Toys',c:'#818CF8'},
  sports:    {e:'🏈',n:'Sports',c:'#FB923C'},
  food:      {e:'🍕',n:'Food & Drink',c:'#FACC15'},
  records:   {e:'🏆',n:'World Records',c:'#FBBF24'},
  brain:     {e:'🧮',n:'Brain Busters',c:'#FDBA74'},
  everyday:  {e:'🧦',n:'Everyday Weirdness',c:'#A3E635'},
  gospel:    {e:'📖',n:'Scriptures & Church History',c:'#60A5FA'},
  when:      {e:'🕰️',n:'History',c:'#F472B6'}   // legacy key used by the offline bank
};
const GENRE_KEYS = Object.keys(CATS).filter(k => k !== 'when');

const QS = [
  // Animal Kingdom (13)
  {c:'animals',q:"How many hearts does an octopus have?",a:3,u:"hearts",f:"Two pump blood through the gills and one pumps it to the rest of the body. Its blood is blue, too."},
  {c:'animals',q:"Up to how many times per minute can a blue-throated hummingbird's heart beat?",a:1260,u:"beats per minute",f:"That's 21 beats every second. A resting human heart beats about 70 times a minute."},
  {c:'animals',q:"The oldest cat on record lived to what age, in years?",a:38,u:"years old",f:"Creme Puff of Austin, Texas (1967–2005). In human terms that's somewhere around 168."},
  {c:'animals',q:"What's the most legs ever counted on a single millipede?",a:1306,u:"legs",f:"Found 200 feet underground in Western Australia and described in 2021, it was the first millipede ever confirmed to have more than 1,000 legs."},
  {c:'animals',q:"How many degrees can an owl turn its head?",a:270,u:"degrees",f:"An owl's eyes can't move in their sockets, so the whole head does the turning. Extra blood vessels in its neck keep blood flowing while it twists."},
  {c:'animals',q:"The longest recorded flight by a chicken lasted how many seconds?",a:13,u:"seconds",f:"13 seconds. That's one second longer than the Wright brothers' first airplane flight."},
  {c:'animals',q:"How many pounds does a blue whale's heart weigh?",a:400,u:"pounds",ab:1,f:"Scientists in Canada preserved one in 2014. At about 400 pounds, it's the largest heart of any animal on Earth."},
  {c:'animals',q:"How many eggs were found inside a single ocean sunfish?",a:300000000,u:"eggs",f:"300 million. That's more eggs than any other animal with a backbone is known to carry."},
  {c:'animals',q:"Scientists estimated that the oldest Greenland shark they studied was how many years old?",a:392,u:"years old",ab:1,f:"Roughly 392 years, which makes it the longest-living animal with a backbone that we know of. It may have been born before the Pilgrims landed in 1620."},
  {c:'animals',q:"How many bones are in a giraffe's neck?",a:7,u:"bones",f:"Seven, the same number as in your neck. A giraffe's are just each about 10 inches long."},
  {c:'animals',q:"How many teeth does an adult dog have?",a:42,u:"teeth",f:"42. An adult human has 32, and a puppy starts out with 28."},
  {c:'animals',q:"How many eyes does a honeybee have?",a:5,u:"eyes",f:"Two big compound eyes, plus three tiny ones on top of its head that sense light."},
  {c:'animals',q:"To make ONE pound of honey, about how many flowers do bees have to visit?",a:2000000,u:"flowers",ab:1,f:"About 2 million. A single worker bee only makes about 1/12 of a teaspoon of honey in her whole life."},
  // The Human Body (5)
  {c:'body',q:"How many bones are in the adult human body?",a:206,u:"bones",f:"More than half of them are in your hands and feet. Babies are born with closer to 300, and some fuse together as they grow."},
  {c:'body',q:"The tallest person in recorded history stood how many inches tall?",a:107,u:"inches",f:"Robert Wadlow was 8 feet 11 inches tall and wore size 37 shoes."},
  {c:'body',q:"The longest case of hiccups on record lasted how many years?",a:68,u:"years",f:"Charles Osborne hiccupped from 1922 to 1990, an estimated 430 million times."},
  {c:'body',q:"About how many times does your heart beat in one day?",a:100000,u:"beats",ab:1,f:"Around 100,000 beats a day, which adds up to roughly 2.5 billion over a lifetime."},
  {c:'body',q:"If you lined up all of one adult's blood vessels end to end, about how many miles long would they stretch?",a:60000,u:"miles",ab:1,f:"That's enough to wrap around the Earth more than twice."},
  // Outer Space (5)
  {c:'space',q:"About how many Earths could fit inside the Sun?",a:1300000,u:"Earths",ab:1,f:"About 1.3 million, and the Sun is only an average-sized star."},
  {c:'space',q:"On average, how many miles away is the Moon?",a:239000,u:"miles",ab:1,f:"Every other planet in the solar system could fit in the gap between Earth and the Moon, with room to spare."},
  {c:'space',q:"One day on Venus (one full spin) lasts how many Earth days?",a:243,u:"Earth days",f:"A year on Venus is only 225 Earth days, so a single day there is longer than its whole year."},
  {c:'space',q:"How many Earth days long is one year on Mars?",a:687,u:"Earth days",f:"So if you're 12 on Earth, you'd only be about 6 on Mars."},
  {c:'space',q:"At the equator, how fast is the Earth spinning, in miles per hour?",a:1000,u:"mph",ab:1,f:"About 1,000 mph, and you can't feel any of it."},
  // World Records (5)
  {c:'records',q:"The Wright brothers' first airplane flight in 1903 lasted how many seconds?",a:12,u:"seconds",f:"12 seconds and 120 feet. The record-holding chicken stayed in the air one second longer."},
  {c:'records',q:"What's the record for most hot dogs (with buns) eaten in 10 minutes at the Nathan's Famous Fourth of July contest?",a:76,u:"hot dogs",f:"Joey Chestnut set the record in 2021. That's one hot dog about every 8 seconds."},
  {c:'records',q:"A Purdue University licking machine needed how many licks to reach the center of a Tootsie Pop?",a:364,u:"licks",f:"The human volunteers in the same study averaged 252 licks."},
  {c:'records',q:"What is the men's 100-meter dash world record, in seconds?",a:9.58,u:"seconds",f:"Usain Bolt ran it in Berlin in 2009 and hit a top speed of almost 28 mph."},
  {c:'records',q:"The oldest person ever verified lived to what age?",a:122,u:"years old",f:"Jeanne Calment of France (1875–1997). As a teenager she met the painter Vincent van Gogh."},
  // Scriptures & Church History (8)
  {c:'gospel',q:"How many books are in the Book of Mormon?",a:15,u:"books",f:"15, from 1 Nephi to Moroni. Words of Mormon counts as one of them."},
  {c:'gospel',q:"How many stripling warriors first marched to battle with Helaman?",a:2000,u:"warriors",f:"Two thousand (Alma 56:3). Sixty more joined them later, and not one of them was killed (Alma 57:25)."},
  {c:'gospel',q:"How old was Methuselah when he died?",a:969,u:"years old",f:"He is the oldest person in the Bible (Genesis 5:27)."},
  {c:'gospel',q:"How many years did Lehi's family travel in the wilderness before reaching the sea?",a:8,u:"years",f:"\"Yea, even eight years in the wilderness\" (1 Nephi 17:4)."},
  {c:'gospel',q:"How old was Joseph Smith at the time of the First Vision?",a:14,u:"years old",f:"It was the spring of 1820, and he was about the same age as everyone in this room."},
  {c:'gospel',q:"How many years did it take to build the Salt Lake Temple?",a:40,u:"years",f:"The cornerstones were laid in 1853 and the temple was dedicated in 1893. Much of the granite was hauled about 20 miles from Little Cottonwood Canyon."},
  {c:'gospel',q:"How many pipes are in the Tabernacle organ on Temple Square?",a:11623,u:"pipes",f:"The biggest pipes are 32 feet tall, and the smallest are shorter than a pencil."},
  {c:'gospel',q:"About how many miles was the pioneer trek from Nauvoo, Illinois to the Salt Lake Valley?",a:1300,u:"miles",ab:1,f:"Around 1,300 miles, and lots of kids your age walked most of it."},
  // Planet Earth (4)
  {c:'earth',q:"How tall is Mount Everest, in feet?",a:29032,u:"feet",f:"That's about 5.5 miles straight up, close to the height where jets cruise."},
  {c:'earth',q:"Counting every section, how many miles long is the Great Wall of China?",a:13171,u:"miles",f:"A 2012 survey measured every branch. Laid out straight, it would reach more than halfway around the Earth."},
  {c:'earth',q:"How many feet tall is the Statue of Liberty, from the ground to the tip of the torch?",a:305,u:"feet",f:"That includes the pedestal. Her index finger alone is 8 feet long."},
  {c:'earth',q:"About how many years old is the oldest known living tree?",a:4800,u:"years old",ab:1,f:"It's a bristlecone pine in California nicknamed \"Methuselah,\" and its exact location is kept secret to protect it."},
  // What Year? (5)
  {c:'when',q:"In what year did the Titanic sink?",a:1912,yr:1,u:"",f:"April 15, 1912, on its very first voyage."},
  {c:'when',q:"In what year did astronauts first walk on the Moon?",a:1969,yr:1,u:"",f:"July 20, 1969. Neil Armstrong and Buzz Aldrin spent about 21 hours on the surface."},
  {c:'when',q:"In what year did the first iPhone go on sale?",a:2007,yr:1,u:"",f:"June 29, 2007. There was no App Store yet; it arrived a year later."},
  {c:'when',q:"In what year was the first video uploaded to YouTube?",a:2005,yr:1,u:"",f:"It was \"Me at the zoo,\" a 19-second clip uploaded on April 23, 2005."},
  {c:'when',q:"In what year was the Golden Spike driven in Utah, completing the first transcontinental railroad?",a:1869,yr:1,u:"",f:"May 10, 1869, at Promontory Summit. Crossing the country went from taking months to about a week."},
  // Brain Busters (5)
  {c:'brain',q:"How many squares are on a chessboard? (Count ALL sizes, from 1×1 up to 8×8.)",a:204,u:"squares",f:"64 + 49 + 36 + 25 + 16 + 9 + 4 + 1 = 204."},
  {c:'brain',q:"How many ridges are on the edge of a U.S. quarter?",a:119,u:"ridges",f:"119. A dime has 118."},
  {c:'brain',q:"If you counted to one billion, one number per second without stopping, about how many years would it take?",a:32,u:"years",ab:1,f:"About 31.7 years, with no sleeping and no snacks."},
  {c:'brain',q:"A Rubik's Cube can be scrambled in about how many QUINTILLION different ways?",a:43,u:"quintillion",ab:1,f:"Exactly 43,252,003,274,489,856,000, and every one of them can be solved in 20 moves or fewer."},
  {c:'brain',q:"How many keys are on a standard piano?",a:88,u:"keys",f:"52 white keys and 36 black ones."},

  /* ---- Pack 2 (append new questions at the END so saved "already played" lists stay valid) ---- */
  {c:'animals',q:"How many legs does a lobster have?",a:10,u:"legs",f:"Ten, and that includes the two big claws. Lobsters taste with their legs, too."},
  {c:'animals',q:"What's the fastest a peregrine falcon has ever been measured diving, in miles per hour?",a:240,u:"mph",ab:1,f:"Around 240 mph. That makes it the fastest animal on the planet, faster than a Formula 1 car."},
  {c:'animals',q:"How many compartments does a cow's stomach have?",a:4,u:"compartments",f:"Four. Cows swallow their food, bring it back up, and chew it again. That's called chewing the cud."},
  {c:'body',q:"How many teeth does an adult have, counting wisdom teeth?",a:32,u:"teeth",f:"32. Plenty of people never get all four wisdom teeth, though."},
  {c:'body',q:"About how many taste buds are on the average person's tongue?",a:10000,u:"taste buds",ab:1,f:"Around 10,000, and each one gets replaced about every two weeks."},
  {c:'space',q:"About how many minutes does it take sunlight to reach Earth?",a:8,u:"minutes",ab:1,f:"About 8 minutes and 20 seconds, so the sunlight you see left the Sun a few minutes ago."},
  {c:'space',q:"How many people have walked on the Moon?",a:12,u:"people",f:"Twelve astronauts, all on Apollo missions between 1969 and 1972."},
  {c:'space',q:"About how many hours long is one day on Jupiter?",a:10,u:"hours",ab:1,f:"Just under 10 hours. It's the fastest-spinning planet, even though it's the biggest."},
  {c:'records',q:"How many Olympic GOLD medals did swimmer Michael Phelps win?",a:23,u:"gold medals",f:"23 golds and 28 medals in all, both all-time records."},
  {c:'records',q:"How many home runs did Babe Ruth hit in his career?",a:714,u:"home runs",f:"714. His record stood for 39 years, until Hank Aaron passed it in 1974."},
  {c:'gospel',q:"How many soldiers did Gideon take into battle against the Midianites?",a:300,u:"soldiers",f:"The Lord cut his army from 32,000 down to 300 so Israel would know who really won the battle (Judges 7)."},
  {c:'gospel',q:"How many people were on Noah's ark?",a:8,u:"people",f:"Noah, his wife, their three sons, and their sons' wives (1 Peter 3:20)."},
  {c:'gospel',q:"How old was Joseph Smith when he received the gold plates?",a:21,u:"years old",f:"He was 21, on September 22, 1827. Moroni had first shown him the plates four years earlier."},
  {c:'gospel',q:"About how old was Mormon when Ammaron first told him about the sacred records?",a:10,u:"years old",ab:1,f:"\"About ten years of age\" (Mormon 1:2). While still a teenager, he was put in command of the Nephite armies."},
  {c:'earth',q:"How many feet tall is the Burj Khalifa in Dubai?",a:2717,u:"feet",f:"2,717 feet, more than twice the height of the Empire State Building's roof."},
  {c:'earth',q:"About how many feet deep is the deepest point in the ocean?",a:36000,u:"feet",ab:1,f:"The Challenger Deep is roughly 36,000 feet down. If you dropped Mount Everest in, its peak would still be more than a mile underwater."},
  {c:'earth',q:"What's the hottest air temperature ever officially recorded on Earth, in °F?",a:134,u:"°F",f:"134°F in Death Valley, California, on July 10, 1913."},
  {c:'when',q:"In what year did the first pioneers enter the Salt Lake Valley?",a:1847,yr:1,u:"",f:"July 24, 1847, which is why Utah celebrates Pioneer Day on July 24."},
  {c:'when',q:"In what year did the very first Star Wars movie come out in theaters?",a:1977,yr:1,u:"",f:"May 25, 1977. Some theaters kept showing it for more than a year."},
  {c:'brain',q:"How many seconds are in one day?",a:86400,u:"seconds",f:"60 × 60 × 24 = 86,400. You've already used a bunch of them today."}
];
