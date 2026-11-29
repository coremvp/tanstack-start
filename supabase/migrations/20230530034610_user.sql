/** 
* USERS
* Note: This table contains user data. Users should only be able to view and update their own data.
*/
CREATE TYPE user_type AS ENUM ('individual', 'enterprise');

CREATE TABLE users (
  id UUID REFERENCES auth.users NOT NULL PRIMARY KEY,
  email TEXT NOT NULL,
  full_name TEXT,
  avatar_url TEXT,
  user_type user_type,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW() NOT NULL,
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW() NOT NULL
);

ALTER TABLE users ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Can view own user data." ON users FOR SELECT USING (auth.uid() = id);
CREATE POLICY "Can update own user data." ON users FOR UPDATE USING (auth.uid() = id);

CREATE INDEX idx_users_id ON users(id);
CREATE INDEX idx_users_user_type ON users(user_type);

COMMENT ON COLUMN users.user_type IS 'Type of lifetime purchase: individual or enterprise';
