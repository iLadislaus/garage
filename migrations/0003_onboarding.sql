-- Экран знакомства: показывается один раз на аккаунт. Своё имя (Google-имя не трогаем).
ALTER TABLE users ADD COLUMN onboarded_at TEXT;
ALTER TABLE users ADD COLUMN nickname TEXT;
