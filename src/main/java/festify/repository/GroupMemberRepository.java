package festify.repository;

import festify.entity.GroupMember;
import festify.entity.GroupRole;

import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;
import java.util.Optional;

public interface GroupMemberRepository extends JpaRepository<GroupMember, Long> {

    List<GroupMember> findByUser_IdOrderByJoinedAtDesc(Long userId);

    Optional<GroupMember> findByGroup_GroupIdAndUser_Id(Long groupId, Long userId);

    boolean existsByGroup_GroupIdAndUser_Id(Long groupId, Long userId);

    long countByGroup_GroupId(Long groupId);

    List<GroupMember> findByGroup_GroupIdOrderByJoinedAtAsc(Long groupId);

    List<GroupMember> findByGroup_GroupIdAndActiveTrueOrderByJoinedAtAsc(Long groupId);

    long countByGroup_GroupIdAndRole(Long groupId, GroupRole role);
}