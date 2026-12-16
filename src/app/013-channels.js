  // Channels ESPN lists that the watch lists in 010-core.js didn't know, so game cards hid them (3.262.2, DJ: Duke vs UCLA,
  // a women's hoops showcase on ION, showed no channel). A card shows only channels with a watch link (3.253.1).
  // ION and BET are national channels, carried by YouTube TV. SEC Network+ and ACC Network Extra stream in the ESPN app;
  // Big Ten Plus is its own service. Fold these into 010-core.js's lists when that shared file is free.
  NATIONAL_TV.push("ION", "BET");
  APPS.b1gplus = ["B1G+", "https://www.bigtenplus.com/"];
  STREAM_APP["SECN+"] = "espn"; STREAM_APP["ACCNX"] = "espn"; STREAM_APP["B1G+"] = "b1gplus";
