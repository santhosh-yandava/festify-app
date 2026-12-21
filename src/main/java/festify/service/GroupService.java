package festify.service;

import festify.dto.AdminBreakdownResponse;
import festify.dto.AdminTrackingResponse;
import festify.dto.CreateGroupRequest;
import festify.dto.GroupMemberResponse;
import festify.dto.GroupResponse;

import java.util.List;

public interface GroupService {

    GroupResponse createGroup(CreateGroupRequest request, String userEmail);

    List<GroupResponse> getMyGroups(String userEmail);

    List<GroupResponse> searchMyGroups(String userEmail, String query);
    
    GroupResponse getGroupDetails(Long groupId, String userEmail);
    
    
    
    GroupResponse updateGroupName(Long groupId, String newGroupName, String userEmail);

    List<GroupMemberResponse> getGroupMembers(Long groupId, String userEmail);

    List<GroupMemberResponse> addGroupMembers(Long groupId, List<Long> memberIds, String userEmail);

    GroupMemberResponse updateMemberRole(Long groupId, Long targetUserId, String newRole, String userEmail);

    void removeMember(Long groupId, Long targetUserId, String userEmail);

    void leaveGroup(Long groupId, String userEmail);
    
    List<AdminTrackingResponse> getAdminTracking(Long groupId, String userEmail);

    AdminBreakdownResponse getAdminBreakdown(Long groupId, Long adminUserId, String userEmail);

    byte[] generateGroupReportPdf(Long groupId, String userEmail);

    void settleAndResetMonth(Long groupId, String userEmail);
    
    public String deleteGroupFromDashboard(Long groupId, String userEmail);
    
}