import { connectDB, User, type UserDocument } from "@myapp/db";
import type { OAuthProfile } from "@myapp/auth";

const providerIdField = {
  google: "googleId",
  github: "githubId",
  facebook: "facebookId",
  instagram: "instagramId",
} as const;

export async function upsertOAuthUser(
  profile: OAuthProfile
): Promise<UserDocument> {
  await connectDB();

  const idField = providerIdField[profile.provider];
  let user = await User.findOne({ [idField]: profile.providerId });

  if (!user && profile.email && !profile.email.endsWith("@instagram.local")) {
    user = await User.findOne({ email: profile.email.toLowerCase() });
  }

  const update: Record<string, string | undefined> = {
    [idField]: profile.providerId,
    name: profile.name,
    image: profile.image,
  };

  if (profile.provider === "github" && profile.username) {
    update.githubUsername = profile.username;
  }

  if (user) {
    user = await User.findByIdAndUpdate(
      user._id,
      { $set: update },
      { new: true }
    );
  } else {
    user = await User.create({
      email: profile.email.toLowerCase(),
      ...update,
    });
  }

  if (!user) throw new Error("Failed to create user");
  return user;
}

export async function createEmailUser(input: {
  email: string;
  passwordHash: string;
  name?: string;
}): Promise<UserDocument> {
  await connectDB();
  const existing = await User.findOne({ email: input.email.toLowerCase() });
  if (existing) {
    throw new Error("An account with this email already exists");
  }
  return User.create({
    email: input.email.toLowerCase(),
    name: input.name,
    passwordHash: input.passwordHash,
  });
}

export async function findUserByEmailWithPassword(
  email: string
): Promise<UserDocument | null> {
  await connectDB();
  return (await User.findOne({ email: email.toLowerCase() }).select(
    "+passwordHash"
  )) as UserDocument | null;
}
