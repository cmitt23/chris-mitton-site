// Song list for the caroling page and the printable handout.
// Both pages read from here, so edit lyrics in this one place.
// Words match the Church's hymnbooks (Hymns, and Hymns—For Home and Church
// for "Go Tell It on the Mountain"), as shown at churchofjesuschrist.org/media/music.
// `audio` is the Church's instrumental accompaniment, streamed from the Church's own servers.
window.CAROLING = {
  title: "Christmas Caroling",
  scripture: {
    text: "Fear not: for, behold, I bring you good tidings of great joy, which shall be to all people. For unto you is born this day in the city of David a Saviour, which is Christ the Lord.",
    ref: "Luke 2:10–11"
  },
  songs: [
    {
      id: "joy",
      audio: "https://assets.churchofjesuschrist.org/4f/6f/4f6f37e215315b0c136a257d60a08830cea55294/joy_to_the_world_accompaniment_eng.mp3",
      page: "https://www.churchofjesuschrist.org/media/music/songs/joy-to-the-world?lang=eng",
      title: "Joy to the World",
      verses: [
        ["Joy to the world, the Lord is come;", "Let earth receive her King!", "Let ev’ry heart prepare him room,", "And Saints and angels sing,", "And Saints and angels sing,", "And Saints, and Saints and angels sing."],
        ["Rejoice! Rejoice when Jesus reigns,", "And Saints their songs employ,", "While fields and floods, rocks, hills, and plains", "Repeat the sounding joy,", "Repeat the sounding joy,", "Repeat, repeat the sounding joy."],
        ["No more will sin and sorrow grow,", "Nor thorns infest the ground;", "He’ll come and make the blessings flow", "Far as the curse was found,", "Far as the curse was found,", "Far as, far as the curse was found."],
        ["Rejoice! Rejoice in the Most High,", "While Israel spreads abroad", "Like stars that glitter in the sky,", "And ever worship God,", "And ever worship God,", "And ever, and ever worship God."]
      ]
    },
    {
      id: "faithful",
      audio: "https://media2.ldscdn.org/assets/music/hymns/2001-01-2020-oh-come-all-ye-faithful-instrumental-192k-eng.mp3",
      page: "https://www.churchofjesuschrist.org/media/music/songs/oh-come-all-ye-faithful?lang=eng",
      title: "Oh, Come, All Ye Faithful",
      refrain: ["Oh, come, let us adore him;", "Oh, come, let us adore him;", "Oh, come, let us adore him,", "Christ, the Lord."],
      verses: [
        ["Oh, come, all ye faithful,", "Joyful and triumphant!", "Oh, come ye, oh come ye to Bethlehem.", "Come and behold him,", "Born the King of angels;"],
        ["Sing, choirs of angels,", "Sing in exultation;", "Sing, all ye citizens of heav’n above!", "Glory to God,", "Glory in the highest;"],
        ["Yea, Lord, we greet thee,", "Born this happy morning;", "Jesus, to thee be all glory giv’n.", "Son of the Father,", "Now in flesh appearing;"]
      ]
    },
    {
      id: "hark",
      audio: "https://assets.churchofjesuschrist.org/5b/ac/5bac63adf926f7e768686730fe47af0df8770532/hark_the_herald_angels_sing_accompaniment_eng.mp3",
      page: "https://www.churchofjesuschrist.org/media/music/songs/hark-the-herald-angels-sing?lang=eng",
      title: "Hark! The Herald Angels Sing",
      refrain: ["Hark! the herald angels sing", "Glory to the newborn King!"],
      verses: [
        ["Hark! the herald angels sing", "Glory to the newborn King!", "Peace on earth and mercy mild,", "God and sinners reconciled!", "Joyful, all ye nations, rise;", "Join the triumph of the skies;", "With th’angelic host proclaim", "Christ is born in Bethlehem!"],
        ["Hail the heav’n-born Prince of Peace!", "Hail the Son of Righteousness!", "Light and life to all he brings,", "Ris’n with healing in his wings.", "Mild he lays his glory by,", "Born that man no more may die;", "Born to raise the sons of earth,", "Born to give them second birth."]
      ]
    },
    {
      id: "angels",
      audio: "https://media2.ldscdn.org/assets/music/hymns/2001-01-2030-angels-we-have-heard-on-high-instrumental-192k-eng.mp3",
      page: "https://www.churchofjesuschrist.org/media/music/songs/angels-we-have-heard-on-high?lang=eng",
      title: "Angels We Have Heard on High",
      refrain: ["Gloria in excelsis Deo.", "Gloria in excelsis Deo."],
      verses: [
        ["Angels we have heard on high", "Sweetly singing o’er the plains,", "And the mountains in reply", "Echoing their joyous strains."],
        ["Shepherds, why this jubilee?", "Why your joyous strains prolong?", "What the gladsome tidings be", "Which inspire your heav’nly song?"],
        ["Come to Bethlehem and see", "Him whose birth the angels sing;", "Come, adore on bended knee", "Christ the Lord, the newborn King."]
      ]
    },
    {
      id: "mountain",
      audio: "https://assets.churchofjesuschrist.org/ge/5t/ge5tz9qino95h64syvfbxalhf7hao0lcs5n74tyb/go_tell_it_on_the_mountain.mp3",
      page: "https://www.churchofjesuschrist.org/media/music/songs/go-tell-it-on-the-mountain?lang=eng",
      title: "Go Tell It on the Mountain",
      refrainFirst: true,
      refrain: ["Go tell it on the mountain,", "Over the hills and ev’rywhere.", "Go tell it on the mountain", "That Jesus Christ is born!"],
      verses: [
        ["While shepherds kept their watching", "O’er silent flocks by night,", "Behold, throughout the heavens", "There shone a holy light."],
        ["The shepherds feared and trembled", "When lo! above the earth", "Rang out the angel chorus", "That hailed our Savior’s birth."],
        ["Down in a lowly manger", "The humble Christ was born,", "And God sent us salvation", "That blessed Christmas morn."]
      ]
    },
    {
      id: "silent",
      audio: "https://assets.churchofjesuschrist.org/3d/60/3d602195e9daf3827419c4db45adbc54e9d7ed1b/silent_night_accompaniment_eng.mp3",
      page: "https://www.churchofjesuschrist.org/media/music/songs/silent-night?lang=eng",
      title: "Silent Night",
      verses: [
        ["Silent night! Holy night!", "All is calm, all is bright", "Round yon virgin mother and Child.", "Holy Infant, so tender and mild,", "Sleep in heavenly peace;", "Sleep in heavenly peace."],
        ["Silent night! Holy night!", "Shepherds quake at the sight!", "Glories stream from heaven afar;", "Heav’nly hosts sing Alleluia!", "Christ, the Savior, is born!", "Christ, the Savior, is born!"],
        ["Silent night! Holy night!", "Son of God, love’s pure light", "Radiant beams from thy holy face,", "With the dawn of redeeming grace,", "Jesus, Lord, at thy birth;", "Jesus, Lord, at thy birth."]
      ]
    }
  ]
};
