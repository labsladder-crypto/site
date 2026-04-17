const { createClient } = require('./node_modules/@supabase/supabase-js');
const supabase = createClient('https://hsuddombpfzeroaftbct.supabase.co', 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImhzdWRkb21icGZ6ZXJvYWZ0YmN0Iiwicm9sZSI6ImFub24iLCJpYXQiOjE3NzYzNjQ0NzIsImV4cCI6MjA5MTk0MDQ3Mn0.rR4u_Z2g24vVue4WYs4bpcObsYu3NG1XOC_S9LIi80I');

(async () => {
    const { data, error } = await supabase.from('events').select('*');
    if (error) {
        console.error('Error fetching events:', error);
        return;
    }
    console.log('--- DATABASE DUMP ---');
    data.forEach(e => {
        console.log(`[${e.name}]`);
        console.log(`ID: ${e.id}`);
        console.log(`DATE: ${e.date}`);
        console.log(`LINEUP: ${JSON.stringify(e.lineup)}`);
        console.log(`NOTES: ${e.notes}`);
        console.log(`COORD: ${e.lat}, ${e.lng}`);
        console.log('---');
    });
})();
