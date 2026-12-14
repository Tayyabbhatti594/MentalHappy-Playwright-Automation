import { test } from '../../../lib/fixtures/index';
import { ChatPage } from '../../../lib/pages/chat/ChatPage';
import { MyGroupsPage } from '../../../lib/pages/dashboard/MyGroupsPage';
import { GroupDetailsPage } from '../../../lib/pages/group/GroupDetailsPage';
import { APP_CONSTANTS } from '../../../lib/data/constants/app-constants';
import { Logger } from '../../../lib/utils/Logger';
import { DataGenerator } from '../../../lib/utils/DataGenerator';

/**
 * Chat Journey: Multi-User Interaction
 * -----------------------------------
 * Bucket 1 — Stateless Authenticated. Uses subscribedMemberPage (member_subscribed.json)
 * and leaderPage (leader.json) fixtures.
 *
 * subscribedMemberPage: member who has already paid to join AMActiveGroup.
 * activeLeaderPage: STAGING_LEADER_ACTIVE_HOSTING_PLAN_USERNAME — owns AMActiveGroup.
 *
 * Navigation: My Groups → Joined tab → click group → Conversations view → chat actions.
 */
test.describe('Chat Journey - Multi-User Interaction', { tag: ['@smoke', '@leader', '@member', '@chat'] }, () => {

    test('Chat Journey: Member sends message, Leader receives and replies, Member verifies reply', async ({ subscribedMemberPage, activeLeaderPage }) => {
        const groupName = APP_CONSTANTS.GROUP_NAME;
        const memberMessage = DataGenerator.generateChatMessage();
        const leaderReply = DataGenerator.generateChatMessage();

        // --- PHASE 1: MEMBER ACTION ---
        await test.step('CHAT-01: Member - Navigate to group and send message', async () => {
            const memberMyGroups = new MyGroupsPage(subscribedMemberPage);
            const memberChat = new ChatPage(subscribedMemberPage);

            await memberMyGroups.openMyGroups(true);
            await memberMyGroups.clickJoinedGroupsTab();
            await memberMyGroups.clickGroupName(groupName);

            await memberChat.waitForChatLoaded(groupName);
            await memberChat.enterChatMessage(memberMessage);
            await memberChat.clickSend();
            await memberChat.verifyChatMessageVisible(memberMessage);
            Logger.info(`Member sent message: ${memberMessage}`);
        });

        // --- PHASE 2: LEADER ACTION ---
        await test.step('CHAT-02: Leader - Verify Member message and send reply', async () => {
            const leaderMyGroups = new MyGroupsPage(activeLeaderPage);
            const leaderGroupDetails = new GroupDetailsPage(activeLeaderPage);
            const leaderChat = new ChatPage(activeLeaderPage);

            await leaderMyGroups.openMyGroups(true);
            await leaderMyGroups.clickJoinedGroupsTab();
            await leaderMyGroups.clickGroupName(groupName);

            // Leader lands on group management dashboard (not chat) — must click Conversations tab
            await leaderGroupDetails.clickConversationsTab();
            await leaderChat.waitForChatLoaded(groupName);

            await leaderChat.verifyChatMessageVisible(memberMessage);
            Logger.success(`Leader verified receipt of Member message: ${memberMessage}`);

            await leaderChat.enterChatMessage(leaderReply);
            await leaderChat.clickSend();
            await leaderChat.verifyChatMessageVisible(leaderReply);
            Logger.info(`Leader sent reply: ${leaderReply}`);
        });

        // --- PHASE 3: FINAL VERIFICATION ---
        await test.step('CHAT-03: Member - Verify Leader reply in real-time', async () => {
            const memberChat = new ChatPage(subscribedMemberPage);

            await memberChat.verifyChatMessageVisible(leaderReply);
            Logger.success('Member successfully received Leader reply in real-time');
        });
    });
});
