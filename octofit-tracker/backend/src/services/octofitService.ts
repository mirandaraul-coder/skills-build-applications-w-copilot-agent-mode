import { Activity, Team, User, Workout } from '../models/index.js';
import mongoose from 'mongoose';

function httpError(status: number, message: string) {
  return Object.assign(new Error(message), { status });
}

export async function listActivities() {
  return Activity.find().lean();
}

export async function createActivity(input: unknown) {
  if (!input || typeof input !== 'object') {
    throw httpError(400, 'Invalid activity input');
  }

  const { userId, teamId, type, minutes } = input as {
    userId?: unknown;
    teamId?: unknown;
    type?: unknown;
    minutes?: unknown;
  };

  if (
    typeof userId !== 'string'
    || typeof teamId !== 'string'
    || typeof type !== 'string'
    || !type.trim()
    || typeof minutes !== 'number'
    || !Number.isFinite(minutes)
    || minutes <= 0
  ) {
    throw httpError(400, 'Invalid activity input');
  }

  if (!mongoose.Types.ObjectId.isValid(userId) || !mongoose.Types.ObjectId.isValid(teamId)) {
    throw httpError(400, 'Invalid user or team ID');
  }

  const [user, team] = await Promise.all([
    User.findById(userId).lean(),
    Team.findById(teamId).lean(),
  ]);

  if (!user) {
    throw httpError(404, 'User not found');
  }
  if (!team) {
    throw httpError(404, 'Team not found');
  }

  return Activity.create({
    user: userId,
    team: teamId,
    type: type.trim(),
    minutes,
    points: minutes,
    occurredAt: new Date(),
  });
}

export async function listTeams() {
  return Team.find().lean();
}

export async function createTeam(_input: unknown) {
  if (!_input || typeof _input !== 'object') {
    throw httpError(400, 'Team name is required');
  }

  const { name, mascot, members } = _input as {
    name?: unknown;
    mascot?: unknown;
    members?: unknown;
  };

  if (typeof name !== 'string' || !name.trim()) {
    throw httpError(400, 'Team name is required');
  }
  if (typeof mascot !== 'string' || !mascot.trim()) {
    throw httpError(400, 'Team mascot is required');
  }

  const memberIds = members === undefined ? [] : members;
  if (!Array.isArray(memberIds)) {
    throw httpError(400, 'Team members must be an array');
  }
  if (!memberIds.every((memberId) => typeof memberId === 'string' && mongoose.Types.ObjectId.isValid(memberId))) {
    throw httpError(400, 'Invalid team member ID');
  }

  const existingMembers = await User.find({
    _id: { $in: memberIds },
  }).select('_id').lean();
  if (existingMembers.length !== memberIds.length) {
    throw httpError(404, 'Team member not found');
  }

  return Team.create({
    name: name.trim(),
    mascot: mascot.trim(),
    members: memberIds,
  });
}

export async function getLeaderboard() {
  const activities = await Activity.find().lean();
  const totals = new Map<string, number>();

  for (const activity of activities) {
    const teamId = activity.team.toString();
    totals.set(teamId, (totals.get(teamId) ?? 0) + activity.points);
  }

  const teams = await Team.find({
    _id: { $in: Array.from(totals.keys()) },
  }).lean();
  const teamsById = new Map(teams.map((team) => [team._id.toString(), team.name]));

  const entries = Array.from(totals.entries())
    .map(([teamId, totalPoints]) => ({
      teamId,
      teamName: teamsById.get(teamId),
      totalPoints,
    }))
    .filter((entry): entry is { teamId: string; teamName: string; totalPoints: number } => typeof entry.teamName === 'string')
    .sort((left, right) =>
      right.totalPoints - left.totalPoints
      || left.teamName.localeCompare(right.teamName)
      || left.teamId.localeCompare(right.teamId)
    );

  return entries.map(({ teamName, totalPoints }, index) => ({
    teamName,
    totalPoints,
    rank: index + 1,
  }));
}

export async function suggestWorkouts(_userEmail: string) {
  const userEmail = _userEmail.trim();
  const user = await User.findOne({ email: userEmail }).lean();
  if (!user) {
    throw httpError(404, 'User not found');
  }

  const recentActivity = await Activity.findOne({ user: user._id })
    .sort({ occurredAt: -1 })
    .lean();

  const goal = typeof user.fitnessGoal === 'string' ? user.fitnessGoal.toLowerCase().trim() : '';
  const activityType = typeof recentActivity?.type === 'string'
    ? recentActivity.type.toLowerCase().trim()
    : '';

  let focus = goal;
  if (!focus && activityType) {
    focus = activityType;
  }

  const activityFocusMap: Record<string, string> = {
    run: 'endurance',
    cycle: 'endurance',
    swim: 'endurance',
    walk: 'mobility',
    strength: 'strength',
  };
  if (activityFocusMap[activityType]) {
    focus = activityFocusMap[activityType];
  }

  const workouts = await Workout.find({ focus }).limit(1).lean();
  if (workouts.length === 0) {
    return [];
  }

  const reason = recentActivity
    ? `Recommended for your ${activityType} activity pattern${goal ? ` and ${goal} fitness goal` : ''}.`
    : `Recommended for your ${goal} fitness goal.`;

  return workouts.map((workout) => ({
    ...workout,
    reason,
  }));
}

export { User };
