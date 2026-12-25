const groups={
Chest:'Bench Press|Incline Bench Press|Decline Bench Press|Dumbbell Bench Press|Incline Dumbbell Press|Chest Press Machine|Smith Machine Bench Press|Dumbbell Fly|Cable Fly|Pec Deck|Push-Up|Chest Dip|Cable Crossover|Floor Press',
Back:'Deadlift|Pull-Up|Chin-Up|Lat Pulldown|Seated Cable Row|Barbell Row|Dumbbell Row|T-Bar Row|Chest Supported Row|Machine Row|Straight Arm Pulldown|Back Extension|Assisted Pull-Up|Inverted Row|Rack Pull|Dumbbell Pullover',
Legs:'Squat|Front Squat|Goblet Squat|Hack Squat|Smith Machine Squat|Leg Press|Leg Extension|Leg Curl|Seated Leg Curl|Romanian Deadlift|Sumo Deadlift|Bulgarian Split Squat|Walking Lunge|Reverse Lunge|Step-Up|Hip Thrust|Glute Bridge|Cable Kickback|Hip Abduction|Hip Adduction|Standing Calf Raise|Seated Calf Raise|Belt Squat|Good Morning|Single Leg Deadlift|Box Jump',
Shoulders:'Overhead Press|Dumbbell Shoulder Press|Arnold Press|Lateral Raise|Cable Lateral Raise|Front Raise|Rear Delt Fly|Reverse Pec Deck|Face Pull|Upright Row|Shrug|Landmine Press|Machine Shoulder Press',
Arms:'Bicep Curl|Barbell Curl|Hammer Curl|Preacher Curl|Cable Curl|Incline Curl|Concentration Curl|Reverse Curl|EZ Bar Curl|Triceps Pushdown|Rope Pushdown|Triceps Extension|Skull Crusher|Triceps Dip|Close Grip Bench Press|Wrist Curl|Triceps Kickback',
Core:'Crunch|Cable Crunch|Sit-Up|Hanging Leg Raise|Russian Twist|Ab Wheel Rollout|Bicycle Crunch|Pallof Press|Dead Bug|Mountain Climber|Wood Chop|Reverse Crunch',
'Full body':'Kettlebell Swing|Burpee|Clean and Jerk|Power Clean|Snatch|Thruster|Wall Ball|Turkish Get-Up|Battle Rope Slam',
Timed:'Plank|Side Plank|Wall Sit|Dead Hang|Farmer Carry|Stretching|Yoga|Mobility|Battle Ropes',
Cardio:'Treadmill|Running|Walking|Cycling|Stationary Bike|Rowing Machine|Stair Climber|Elliptical|Jump Rope|Swimming|Air Bike|Incline Walk|Sprint Intervals|Sled Push|Boxing'
}
const library=Object.entries(groups).flatMap(([group,names])=>names.split('|').map(name=>({name,group,unit:['Timed','Cardio'].includes(group)?'min':'kg'})))
const challenges=[
['Fresh Start','Share one small habit you practiced today.'],
['Buddy Boost','Give a teammate a shout-out for something specific.'],
['Mobility Week','Share a stretch or mobility move from your day.'],
['Outside Seven','Share a moment of movement outdoors.'],
['Form Focus','Share a technique cue you practiced.'],
['Step It Up','Post your daily step count or a walking highlight.'],
['New Moves','Share a movement or variation you explored.'],
['Balance Week','Post a balance exercise or a moment of recovery.'],
['Core Week','Share a core movement you practiced or reviewed.'],
['Cardio Mix','Share your favorite way to get moving today.'],
['Small Wins','Post one personal win from today.'],
['Finish Strong','Share a fitness lesson from your year.']
]
