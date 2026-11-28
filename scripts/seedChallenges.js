require('dotenv').config();
const { connectDB } = require('../config/db');
const Challenge = require('../models/Challenge');

const challenges = [
  ['Two Sum','Arrays','Beginner','two-sum',20],['Best Time to Buy and Sell Stock','Arrays','Beginner','best-time-to-buy-and-sell-stock',20],
  ['Contains Duplicate','Arrays','Beginner','contains-duplicate',15],['Product of Array Except Self','Arrays','Intermediate','product-of-array-except-self',35],
  ['Maximum Subarray','Arrays','Intermediate','maximum-subarray',30],['Trapping Rain Water','Arrays','Advanced','trapping-rain-water',50],
  ['Valid Anagram','Strings','Beginner','valid-anagram',15],['Longest Substring Without Repeating Characters','Strings','Intermediate','longest-substring-without-repeating-characters',35],
  ['Longest Palindromic Substring','Strings','Intermediate','longest-palindromic-substring',40],['Minimum Window Substring','Strings','Advanced','minimum-window-substring',55],
  ['Group Anagrams','Hashing','Intermediate','group-anagrams',30],['Top K Frequent Elements','Hashing','Intermediate','top-k-frequent-elements',30],
  ['Longest Consecutive Sequence','Hashing','Intermediate','longest-consecutive-sequence',35],
  ['Reverse Linked List','Linked Lists','Beginner','reverse-linked-list',20],['Merge Two Sorted Lists','Linked Lists','Beginner','merge-two-sorted-lists',20],
  ['Linked List Cycle','Linked Lists','Beginner','linked-list-cycle',20],['Merge k Sorted Lists','Linked Lists','Advanced','merge-k-sorted-lists',50],
  ['Valid Parentheses','Stacks and Queues','Beginner','valid-parentheses',20],['Min Stack','Stacks and Queues','Intermediate','min-stack',30],
  ['Daily Temperatures','Stacks and Queues','Intermediate','daily-temperatures',30],['Largest Rectangle in Histogram','Stacks and Queues','Advanced','largest-rectangle-in-histogram',55],
  ['Binary Search','Binary Search','Beginner','binary-search',15],['Search in Rotated Sorted Array','Binary Search','Intermediate','search-in-rotated-sorted-array',35],
  ['Median of Two Sorted Arrays','Binary Search','Advanced','median-of-two-sorted-arrays',60],
  ['Maximum Depth of Binary Tree','Trees','Beginner','maximum-depth-of-binary-tree',15],['Invert Binary Tree','Trees','Beginner','invert-binary-tree',15],
  ['Validate Binary Search Tree','Trees','Intermediate','validate-binary-search-tree',30],['Binary Tree Maximum Path Sum','Trees','Advanced','binary-tree-maximum-path-sum',55],
  ['Number of Islands','Graphs','Intermediate','number-of-islands',35],['Course Schedule','Graphs','Intermediate','course-schedule',40],['Word Ladder','Graphs','Advanced','word-ladder',55],
  ['Climbing Stairs','Dynamic Programming','Beginner','climbing-stairs',20],['Coin Change','Dynamic Programming','Intermediate','coin-change',40],
  ['Longest Increasing Subsequence','Dynamic Programming','Intermediate','longest-increasing-subsequence',40],['Edit Distance','Dynamic Programming','Advanced','edit-distance',55]
].map(([title, topic, difficulty, slug, estimatedMinutes]) => ({
  title,
  topic,
  difficulty,
  problemUrl: `https://leetcode.com/problems/${slug}/`,
  estimatedMinutes,
  description: `Solve "${title}" (${topic}, ${difficulty}).`
}));

connectDB();
const count = Challenge.upsertMany(challenges);
console.log(`Seeded ${challenges.length} challenges (total in local database: ${count})`);
