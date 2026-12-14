# Continue on another computer

1. Install [Git](https://git-scm.com) and [Node.js](https://nodejs.org) 24.
2. Get the code:

       git clone https://github.com/VikShekhawat13/little-steps.git D:\Maternitytracker
       cd D:\Maternitytracker
       npm install

3. Set your commit name for this project. Use the private GitHub address from [your email settings](https://github.com/settings/emails), because the repository is public.

       git config user.name "Your Name"
       git config user.email "12345+name@users.noreply.github.com"

4. Sign in to Expo and fetch the app's settings. This writes `.env.local`, which is never committed.

       npx eas-cli@latest login
       npx eas-cli@latest env:pull --environment preview

5. Check that everything works:

       npm run typecheck
       npm run lint
       npm test

The Android signing key is kept by Expo, so there is nothing to copy for builds. Entries made in the app are on the phones, not on the computer.
