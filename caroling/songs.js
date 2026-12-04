// Song list for the caroling page and the printable handout.
// Both pages read from here, so edit lyrics in this one place.
// 4th Ward Christmas Party: one verse (and chorus) of each song.
// Words match the Church's Hymns and Children's Songbook, as shown at churchofjesuschrist.org/media/music.
// `audio` is the Church's instrumental accompaniment, streamed from the Church's own servers.
window.CAROLING = {
  title: "4th Ward Christmas Party",
  scripture: {
    text: "Fear not: for, behold, I bring you good tidings of great joy, which shall be to all people. For unto you is born this day in the city of David a Saviour, which is Christ the Lord.",
    ref: "Luke 2:10–11"
  },
  songs: [
    {
      id: "faithful",
      audio: "https://media2.ldscdn.org/assets/music/hymns/2001-01-2020-oh-come-all-ye-faithful-instrumental-192k-eng.mp3",
      page: "https://www.churchofjesuschrist.org/media/music/songs/oh-come-all-ye-faithful?lang=eng",
      title: "Oh, Come, All Ye Faithful",
      refrain: ["Oh, come, let us adore him;", "Oh, come, let us adore him;", "Oh, come, let us adore him,", "Christ, the Lord."],
      verses: [
        ["Oh, come, all ye faithful,", "Joyful and triumphant!", "Oh, come ye, oh come ye to Bethlehem.", "Come and behold him,", "Born the King of angels;"]
      ]
    },
    {
      id: "joseph",
      audio: "https://assets.churchofjesuschrist.org/ba/81/ba819d14211ff6300e9592537622faa20265157f/al_irse_a_belen_josemusica_solo.mp3",
      page: "https://www.churchofjesuschrist.org/media/music/songs/when-joseph-went-to-bethlehem?lang=eng",
      title: "When Joseph Went to Bethlehem",
      verses: [
        ["When Joseph went to Bethlehem, I think he took great care", "To place his tools and close his shop and leave no shavings there.", "He urged the donkey forward then, with Mary on its back,", "And carried bread and goat cheese in a little linen sack."]
      ]
    },
    {
      id: "stable",
      audio: "https://assets.churchofjesuschrist.org/07/53/07531cc666abbc851a4de6587120e5d88fe8da2b/dentro_de_un_establo_humildemusica_solo.mp3",
      page: "https://www.churchofjesuschrist.org/media/music/songs/once-within-a-lowly-stable?lang=eng",
      title: "Once within a Lowly Stable",
      verses: [
        ["Once within a lowly stable,", "Where the sheep and oxen lay,", "A loving mother laid her baby", "In a manger filled with hay.", "Mary was the mother there,", "And the Christ that baby fair."]
      ]
    },
    {
      id: "noel",
      audio: "https://assets.churchofjesuschrist.org/da/da/dadac4012767e0e449d7fb8e236b09c698b3270f/the_first_noel_accompaniment_eng.mp3",
      page: "https://www.churchofjesuschrist.org/media/music/songs/the-first-noel?lang=eng",
      title: "The First Noel",
      refrain: ["Noel, Noel, Noel, Noel!", "Born is the King of Israel!"],
      verses: [
        ["The first Noel the angel did say", "Was to certain poor shepherds\nin fields as they lay,", "In fields where they lay keeping their sheep", "On a cold winter’s night that was so deep."]
      ]
    },
    {
      id: "angels",
      audio: "https://media2.ldscdn.org/assets/music/hymns/2001-01-2030-angels-we-have-heard-on-high-instrumental-192k-eng.mp3",
      page: "https://www.churchofjesuschrist.org/media/music/songs/angels-we-have-heard-on-high?lang=eng",
      title: "Angels We Have Heard on High",
      refrain: ["Gloria in excelsis Deo.", "Gloria in excelsis Deo."],
      verses: [
        ["Angels we have heard on high", "Sweetly singing o’er the plains,", "And the mountains in reply", "Echoing their joyous strains."]
      ]
    },
    {
      id: "joy",
      audio: "https://assets.churchofjesuschrist.org/4f/6f/4f6f37e215315b0c136a257d60a08830cea55294/joy_to_the_world_accompaniment_eng.mp3",
      page: "https://www.churchofjesuschrist.org/media/music/songs/joy-to-the-world?lang=eng",
      title: "Joy to the World",
      verses: [
        ["Joy to the world, the Lord is come;", "Let earth receive her King!", "Let ev’ry heart prepare him room,", "And Saints and angels sing,", "And Saints and angels sing,", "And Saints, and Saints and angels sing."]
      ]
    },
    {
      id: "silent",
      audio: "https://assets.churchofjesuschrist.org/3d/60/3d602195e9daf3827419c4db45adbc54e9d7ed1b/silent_night_accompaniment_eng.mp3",
      page: "https://www.churchofjesuschrist.org/media/music/songs/silent-night?lang=eng",
      title: "Silent Night",
      verses: [
        ["Silent night! Holy night!", "All is calm, all is bright", "Round yon virgin mother and Child.", "Holy Infant, so tender and mild,", "Sleep in heavenly peace;", "Sleep in heavenly peace."]
      ]
    }
  ]
};
