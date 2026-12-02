// Song list for the caroling page and the printable handout.
// Both pages read from here, so edit lyrics in this one place.
// All texts are traditional and in the public domain.
window.CAROLING = {
  title: "Christmas Caroling",
  scripture: {
    text: "Fear not: for, behold, I bring you good tidings of great joy, which shall be to all people. For unto you is born this day in the city of David a Saviour, which is Christ the Lord.",
    ref: "Luke 2:10–11"
  },
  songs: [
    {
      id: "joy",
      title: "Joy to the World",
      verses: [
        ["Joy to the world! The Lord is come;", "Let earth receive her King;", "Let every heart prepare Him room,", "And heaven and nature sing,", "And heaven and nature sing,", "And heaven, and heaven, and nature sing."],
        ["Joy to the earth! The Savior reigns;", "Let men their songs employ;", "While fields and floods, rocks, hills, and plains", "Repeat the sounding joy,", "Repeat the sounding joy,", "Repeat, repeat the sounding joy."],
        ["He rules the world with truth and grace,", "And makes the nations prove", "The glories of His righteousness,", "And wonders of His love,", "And wonders of His love,", "And wonders, wonders of His love."]
      ]
    },
    {
      id: "faithful",
      title: "O Come, All Ye Faithful",
      refrain: ["O come, let us adore Him,", "O come, let us adore Him,", "O come, let us adore Him,", "Christ the Lord."],
      verses: [
        ["O come, all ye faithful,", "Joyful and triumphant,", "O come ye, O come ye to Bethlehem.", "Come and behold Him,", "Born the King of angels;"],
        ["Sing, choirs of angels,", "Sing in exultation;", "Sing, all ye citizens of heaven above!", "Glory to God,", "Glory in the highest;"],
        ["Yea, Lord, we greet Thee,", "Born this happy morning;", "Jesus, to Thee be all glory given;", "Word of the Father,", "Now in flesh appearing;"]
      ]
    },
    {
      id: "hark",
      title: "Hark! The Herald Angels Sing",
      refrain: ["Hark! the herald angels sing,", "“Glory to the newborn King!”"],
      verses: [
        ["Hark! the herald angels sing,", "“Glory to the newborn King;", "Peace on earth, and mercy mild,", "God and sinners reconciled!”", "Joyful, all ye nations, rise,", "Join the triumph of the skies;", "With th’ angelic host proclaim,", "“Christ is born in Bethlehem!”"],
        ["Christ, by highest heaven adored;", "Christ, the everlasting Lord;", "Late in time behold Him come,", "Offspring of a virgin’s womb.", "Veiled in flesh the Godhead see;", "Hail th’ incarnate Deity,", "Pleased as man with men to dwell,", "Jesus, our Emmanuel."],
        ["Hail the heaven-born Prince of Peace!", "Hail the Sun of Righteousness!", "Light and life to all He brings,", "Ris’n with healing in His wings.", "Mild He lays His glory by,", "Born that man no more may die,", "Born to raise the sons of earth,", "Born to give them second birth."]
      ]
    },
    {
      id: "angels",
      title: "Angels We Have Heard on High",
      refrain: ["Gloria in excelsis Deo!", "Gloria in excelsis Deo!"],
      verses: [
        ["Angels we have heard on high,", "Sweetly singing o’er the plains,", "And the mountains in reply", "Echoing their joyous strains."],
        ["Shepherds, why this jubilee?", "Why your joyous strains prolong?", "What the gladsome tidings be", "Which inspire your heavenly song?"],
        ["Come to Bethlehem and see", "Him whose birth the angels sing;", "Come, adore on bended knee", "Christ the Lord, the newborn King."]
      ]
    },
    {
      id: "mountain",
      title: "Go Tell It on the Mountain",
      refrainFirst: true,
      refrain: ["Go, tell it on the mountain,", "Over the hills and everywhere;", "Go, tell it on the mountain", "That Jesus Christ is born."],
      verses: [
        ["While shepherds kept their watching", "O’er silent flocks by night,", "Behold, throughout the heavens", "There shone a holy light."],
        ["The shepherds feared and trembled", "When lo! above the earth", "Rang out the angel chorus", "That hailed our Savior’s birth."],
        ["Down in a lowly manger", "The humble Christ was born,", "And God sent us salvation", "That blessed Christmas morn."]
      ]
    },
    {
      id: "silent",
      title: "Silent Night",
      verses: [
        ["Silent night, holy night,", "All is calm, all is bright", "Round yon virgin mother and Child.", "Holy Infant so tender and mild,", "Sleep in heavenly peace,", "Sleep in heavenly peace."],
        ["Silent night, holy night,", "Shepherds quake at the sight;", "Glories stream from heaven afar,", "Heavenly hosts sing Alleluia!", "Christ the Savior is born,", "Christ the Savior is born!"],
        ["Silent night, holy night,", "Son of God, love’s pure light", "Radiant beams from Thy holy face", "With the dawn of redeeming grace,", "Jesus, Lord, at Thy birth,", "Jesus, Lord, at Thy birth."]
      ]
    }
  ]
};
