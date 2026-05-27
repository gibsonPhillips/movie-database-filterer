const fs = require('fs');
const readline = require('readline');

// config parameters
const MIN_VOTES = 10000;
const MIN_RATING = 5.0;
const START_YEAR = 1970;

async function processImdbData() {
  console.time('Processing Time');
  
  // Map ratings for easy processing later
  const ratingsMap = new Map();
  console.log('1) Reading ratings into memory...');
  
  const ratingsStream = fs.createReadStream('title.ratings.tsv');
  const rlRatings = readline.createInterface({ input: ratingsStream, crlfDelay: Infinity });

  for await (const line of rlRatings) {
    const [tconst, averageRating, numVotes] = line.split('\t');
    const votes = parseInt(numVotes, 10);
    const rating = parseFloat(averageRating);

    // Only map movies that meet baseline popularity criteria
    if (votes >= MIN_VOTES && rating >= MIN_RATING) {
      ratingsMap.set(tconst, { r: rating, v: votes });
    }
  }
  console.log(`Mapped ${ratingsMap.size} highly-voted titles.`);

  // main
  console.log('2) Processing titles and matching ratings...');
  const basicsStream = fs.createReadStream('title.basics.tsv');
  const rlBasics = readline.createInterface({ input: basicsStream, crlfDelay: Infinity });

  const finalMovies = [];
  let checkedCount = 0;

  for await (const line of rlBasics) {
    checkedCount++;
    if (checkedCount % 500000 === 0) {
      console.log(`  Parsed ${checkedCount} raw rows...`);
    }

    const [tconst, titleType, primaryTitle, originalTitle, isAdult, startYear, endYear, runtimeMinutes, genres ] = line.split('\t');

    // filter by year
    const year = parseInt(startYear, 10);
    if (isNaN(year) || year < START_YEAR) continue;

    // filter by medium (only movies)
    if (titleType !== 'movie') continue;

    // filter by rating
    const ratingData = ratingsMap.get(tconst);
    if (!ratingData) continue;


    finalMovies.push({
      i: tconst,
      t: primaryTitle,
      y: year,
      // r: ratingData.r,
      // v: ratingData.v,
      g: genres
    });
  }

  // Write to file
  console.log(`Step 3: Writing ${finalMovies.length} filtered movies to JSON...`);
  fs.writeFileSync('movies.json', JSON.stringify(finalMovies));
  
  console.log('Success! Your static database is ready in movies.json');
  console.timeEnd('Processing Time');
}

processImdbData().catch(console.error);
